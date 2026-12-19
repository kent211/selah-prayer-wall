import { z } from 'zod';
import {
  DAILY_RATE_LIMIT_MAX_SUBMISSIONS,
  DUPLICATE_WINDOW_MS,
  ENCOURAGEMENT_OPTIONS,
  MAX_ACTIVE_PRAYERS_PER_DEVICE,
  MAX_ANSWERED_PRAYERS_PER_DEVICE,
  MAX_PRAISE_NOTE_LENGTH,
  PRAYER_CATEGORIES,
  PUBLIC_ANSWERED_PRAYERS_LIMIT,
  RATE_LIMIT_MAX_SUBMISSIONS,
  RATE_LIMIT_WINDOW_MS,
  REPORT_RATE_LIMIT_MAX_PER_HOUR,
  STORAGE_KEYS,
} from '@/lib/constants';
import { getDeviceId } from '@/lib/deviceId';
import {
  normalizeForDuplicateCheck,
  sanitizeSingleLine,
  sanitizeText,
} from '@/lib/sanitize';
import { moderationReportSchema } from '@/features/moderation/schemas/moderationReportSchema';
import { prayerRequestSchema } from '@/features/prayer-request/schemas/prayerRequestSchema';
import type {
  CreateModerationReportInput,
  CreatePrayerInput,
  EncouragementMessage,
  MarkPrayerAnsweredInput,
  ModerationReport,
  PrayerAcknowledgment,
  PrayerEncouragement,
  PrayerRequest,
  PrayerRequestView,
  SavedPrayer,
} from '@/types/prayer';
import type {
  PrayerRepository,
  ReportPrayerResult,
  SetEncouragementResult,
  ToggleAcknowledgmentResult,
  ToggleSavedResult,
} from './prayerRepository';
import { buildSeedData } from './seedData';

const prayerRequestRecordSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().nullable(),
  isAnonymous: z.boolean(),
  content: z.string().min(1),
  category: z.enum(PRAYER_CATEGORIES),
  status: z.enum(['active', 'answered', 'archived', 'removed']),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  answeredAt: z.string().nullable().optional(),
  praiseNote: z.string().nullable().optional(),
  authorParticipantId: z.string().optional(),
  deviceId: z.string().optional(),
});

const prayerAcknowledgmentRecordSchema = z.object({
  id: z.string().min(1),
  prayerRequestId: z.string().min(1),
  participantId: z.string().min(1),
  createdAt: z.string().min(1),
});

const prayerEncouragementRecordSchema = z.object({
  id: z.string().min(1),
  prayerRequestId: z.string().min(1),
  participantId: z.string().min(1),
  message: z.enum(ENCOURAGEMENT_OPTIONS),
  createdAt: z.string().min(1),
});

const savedPrayerRecordSchema = z.object({
  id: z.string().min(1),
  prayerRequestId: z.string().min(1),
  participantId: z.string().min(1),
  createdAt: z.string().min(1),
});

const moderationReportRecordSchema = z.object({
  id: z.string().min(1),
  prayerRequestId: z.string().min(1),
  reporterId: z.string().min(1),
  reason: z.enum([
    'spam',
    'sensitive_personal_info',
    'inappropriate',
    'harassment',
    'other',
  ]),
  details: z.string().nullable(),
  status: z.enum(['open', 'reviewed', 'dismissed', 'actioned']),
  createdAt: z.string().min(1),
});

function createEmptyEncouragementCounts(): Record<EncouragementMessage, number> {
  return {
    'Praying for peace': 0,
    'Standing with you': 0,
    'Trusting God with you': 0,
    'Lifting you up': 0,
  };
}

function summarizeEncouragements(
  prayerRequestId: string,
  allEncouragements: PrayerEncouragement[],
  participantId: string,
): SetEncouragementResult {
  const counts = createEmptyEncouragementCounts();
  const seenParticipants = new Set<string>();
  let myEncouragement: EncouragementMessage | null = null;

  for (const entry of allEncouragements) {
    if (entry.prayerRequestId !== prayerRequestId) {
      continue;
    }
    if (seenParticipants.has(entry.participantId)) {
      continue;
    }
    seenParticipants.add(entry.participantId);
    counts[entry.message] = (counts[entry.message] ?? 0) + 1;
    if (entry.participantId === participantId) {
      myEncouragement = entry.message;
    }
  }

  return {
    encouragements: counts,
    totalEncouragements: seenParticipants.size,
    myEncouragement,
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class PrayerStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrayerStorageError';
  }
}

export class DuplicatePrayerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicatePrayerError';
  }
}

export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class ActivePrayerLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ActivePrayerLimitError';
  }
}

export interface LocalStorageRepositoryOptions {
  storage?: Storage;
  seedIfEmpty?: boolean;
}

/**
 * Local-browser persistence adapter for the Selah MVP prototype.
 *
 * IMPORTANT: localStorage is suitable for single-browser prototyping only.
 * It is NOT a shared, multi-user, or secure production database.
 */
export class LocalStoragePrayerRepository implements PrayerRepository {
  private readonly storage: Storage | null;
  private readonly seedIfEmpty: boolean;

  constructor(options: LocalStorageRepositoryOptions = {}) {
    if (options.storage) {
      this.storage = options.storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
    this.seedIfEmpty = options.seedIfEmpty ?? true;
    this.ensureInitialized();
  }

  private ensureInitialized(): void {
    if (!this.storage) {
      return;
    }

    try {
      const initialized = this.storage.getItem(STORAGE_KEYS.initialized);
      if (initialized === 'true') {
        if (this.storage.getItem(STORAGE_KEYS.encouragements) === null) {
          this.writeJson(STORAGE_KEYS.encouragements, []);
        }
        if (this.storage.getItem(STORAGE_KEYS.reports) === null) {
          this.writeJson(STORAGE_KEYS.reports, []);
        }
        if (!this.seedIfEmpty) {
          const isSeedId = (id: string) => id.startsWith('seed-prayer-');
          const requests = this.readValidatedList(
            STORAGE_KEYS.requests,
            prayerRequestRecordSchema,
          );
          if (requests.some((r) => isSeedId(r.id))) {
            this.writeJson(
              STORAGE_KEYS.requests,
              requests.filter((r) => !isSeedId(r.id)),
            );
            this.writeJson(
              STORAGE_KEYS.acknowledgments,
              this.readValidatedList(
                STORAGE_KEYS.acknowledgments,
                prayerAcknowledgmentRecordSchema,
              ).filter((a) => !isSeedId(a.prayerRequestId)),
            );
            this.writeJson(
              STORAGE_KEYS.encouragements,
              this.readValidatedList(
                STORAGE_KEYS.encouragements,
                prayerEncouragementRecordSchema,
              ).filter((e) => !isSeedId(e.prayerRequestId)),
            );
            this.writeJson(
              STORAGE_KEYS.savedPrayers,
              this.readValidatedList(
                STORAGE_KEYS.savedPrayers,
                savedPrayerRecordSchema,
              ).filter((s) => !isSeedId(s.prayerRequestId)),
            );
            this.writeJson(
              STORAGE_KEYS.reports,
              this.readValidatedList(
                STORAGE_KEYS.reports,
                moderationReportRecordSchema,
              ).filter((rep) => !isSeedId(rep.prayerRequestId)),
            );
          }
        }
        return;
      }

      if (this.seedIfEmpty) {
        const seed = buildSeedData();
        this.writeJson(STORAGE_KEYS.requests, seed.requests);
        this.writeJson(STORAGE_KEYS.acknowledgments, seed.acknowledgments);
        this.writeJson(STORAGE_KEYS.encouragements, seed.encouragements);
      } else {
        this.writeJson(STORAGE_KEYS.requests, []);
        this.writeJson(STORAGE_KEYS.acknowledgments, []);
        this.writeJson(STORAGE_KEYS.encouragements, []);
      }
      this.writeJson(STORAGE_KEYS.savedPrayers, []);
      this.writeJson(STORAGE_KEYS.reports, []);
      this.storage.setItem(STORAGE_KEYS.initialized, 'true');
    } catch {
      // Storage may be unavailable in restricted environments; operations handle cleanly.
    }
  }

  private readValidatedList<T>(key: string, schema: z.ZodType<T>): T[] {
    if (!this.storage) {
      return [];
    }

    try {
      const raw = this.storage.getItem(key);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      const valid: T[] = [];
      for (const item of parsed) {
        const result = schema.safeParse(item);
        if (result.success) {
          valid.push(result.data);
        }
      }
      return valid;
    } catch {
      return [];
    }
  }

  private writeJson(key: string, value: unknown): void {
    if (!this.storage) {
      throw new PrayerStorageError(
        'Browser storage is currently unavailable. Please check your browser privacy settings and try again.',
      );
    }

    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      throw new PrayerStorageError(
        'We could not save your changes in browser storage. It may be full or restricted.',
      );
    }
  }

  getParticipantId(): string {
    if (!this.storage) {
      return 'ephemeral-participant';
    }

    try {
      const existing = this.storage.getItem(STORAGE_KEYS.participantId);
      if (existing && existing.trim().length > 0) {
        return existing;
      }
      const nextId = generateId('participant');
      this.storage.setItem(STORAGE_KEYS.participantId, nextId);
      return nextId;
    } catch {
      return 'ephemeral-participant';
    }
  }

  private getCurrentDeviceId(): string {
    return getDeviceId(this.storage ?? undefined);
  }

  private readRequests(): PrayerRequest[] {
    return this.readValidatedList(STORAGE_KEYS.requests, prayerRequestRecordSchema);
  }

  private readAcknowledgments(): PrayerAcknowledgment[] {
    return this.readValidatedList(
      STORAGE_KEYS.acknowledgments,
      prayerAcknowledgmentRecordSchema,
    );
  }

  private readEncouragements(): PrayerEncouragement[] {
    return this.readValidatedList(
      STORAGE_KEYS.encouragements,
      prayerEncouragementRecordSchema,
    );
  }

  private readSaved(): SavedPrayer[] {
    return this.readValidatedList(STORAGE_KEYS.savedPrayers, savedPrayerRecordSchema);
  }

  private readReports(): ModerationReport[] {
    return this.readValidatedList(STORAGE_KEYS.reports, moderationReportRecordSchema);
  }

  private isOwnedByCurrent(request: PrayerRequest, participantId: string, deviceId: string): boolean {
    return (
      request.authorParticipantId === participantId ||
      (Boolean(request.deviceId) && request.deviceId === deviceId)
    );
  }

  private toView(
    request: PrayerRequest,
    acknowledgments: PrayerAcknowledgment[],
    encouragements: PrayerEncouragement[],
    savedPrayers: SavedPrayer[],
    reports: ModerationReport[],
    participantId: string,
    deviceId: string,
  ): PrayerRequestView {
    const requestAcks = acknowledgments.filter(
      (ack) => ack.prayerRequestId === request.id,
    );
    const uniqueParticipants = new Set(requestAcks.map((ack) => ack.participantId));
    const savedEntry = savedPrayers.find(
      (entry) =>
        entry.prayerRequestId === request.id && entry.participantId === participantId,
    );
    const encouragementSummary = summarizeEncouragements(
      request.id,
      encouragements,
      participantId,
    );
    const hasReported = reports.some(
      (report) =>
        report.prayerRequestId === request.id && report.reporterId === participantId,
    );

    return {
      id: request.id,
      displayName: request.isAnonymous ? null : request.displayName,
      isAnonymous: request.isAnonymous,
      content: request.content,
      category: request.category,
      status: request.status,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
      answeredAt: request.answeredAt ?? null,
      praiseNote: request.praiseNote ?? null,
      prayingCount: uniqueParticipants.size,
      hasPrayed: uniqueParticipants.has(participantId),
      isSaved: Boolean(savedEntry),
      savedAt: savedEntry ? savedEntry.createdAt : null,
      ...encouragementSummary,
      hasReported,
      isMine: this.isOwnedByCurrent(request, participantId, deviceId),
    };
  }

  async listPrayers(): Promise<PrayerRequestView[]> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests().filter((req) => req.status === 'active');
    const acknowledgments = this.readAcknowledgments();
    const encouragements = this.readEncouragements();
    const savedPrayers = this.readSaved();
    const reports = this.readReports();

    return requests
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((req) =>
        this.toView(
          req,
          acknowledgments,
          encouragements,
          savedPrayers,
          reports,
          participantId,
          deviceId,
        ),
      );
  }

  async listAnsweredPrayers(
    limit: number = PUBLIC_ANSWERED_PRAYERS_LIMIT,
  ): Promise<PrayerRequestView[]> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests().filter((req) => req.status === 'answered');
    const acknowledgments = this.readAcknowledgments();
    const encouragements = this.readEncouragements();
    const savedPrayers = this.readSaved();
    const reports = this.readReports();

    return requests
      .sort((a, b) => {
        const aTime = new Date(a.answeredAt ?? a.updatedAt ?? a.createdAt).getTime();
        const bTime = new Date(b.answeredAt ?? b.updatedAt ?? b.createdAt).getTime();
        return bTime - aTime;
      })
      .slice(0, limit)
      .map((req) =>
        this.toView(
          req,
          acknowledgments,
          encouragements,
          savedPrayers,
          reports,
          participantId,
          deviceId,
        ),
      );
  }

  async listMyPrayers(): Promise<PrayerRequestView[]> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests().filter(
      (req) =>
        (req.status === 'active' || req.status === 'answered') &&
        this.isOwnedByCurrent(req, participantId, deviceId),
    );
    const acknowledgments = this.readAcknowledgments();
    const encouragements = this.readEncouragements();
    const savedPrayers = this.readSaved();
    const reports = this.readReports();

    return requests
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((req) =>
        this.toView(
          req,
          acknowledgments,
          encouragements,
          savedPrayers,
          reports,
          participantId,
          deviceId,
        ),
      );
  }

  async getPrayerById(id: string): Promise<PrayerRequestView | null> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const request = this.readRequests().find(
      (req) =>
        req.id === id &&
        (req.status === 'active' ||
          (req.status === 'answered' &&
            this.isOwnedByCurrent(req, participantId, deviceId))),
    );
    if (!request) {
      return null;
    }

    return this.toView(
      request,
      this.readAcknowledgments(),
      this.readEncouragements(),
      this.readSaved(),
      this.readReports(),
      participantId,
      deviceId,
    );
  }

  async createPrayer(input: CreatePrayerInput): Promise<PrayerRequestView> {
    const parsed = prayerRequestSchema.safeParse({
      isAnonymous: input.isAnonymous,
      displayName: input.displayName ?? '',
      category: input.category,
      content: input.content,
      website: input.website ?? '',
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      throw new Error(
        firstIssue?.message ?? 'Please review your prayer request and try again.',
      );
    }

    const urlMatches = parsed.data.content.match(/(https?:\/\/|www\.)/gi) ?? [];
    if (urlMatches.length > 2) {
      throw new Error('Prayer requests cannot contain multiple web links.');
    }

    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests();
    const now = Date.now();
    const normalizedContent = normalizeForDuplicateCheck(parsed.data.content);

    const activeOwnedCount = requests.filter(
      (req) =>
        req.status === 'active' &&
        this.isOwnedByCurrent(req, participantId, deviceId),
    ).length;

    if (activeOwnedCount >= MAX_ACTIVE_PRAYERS_PER_DEVICE) {
      throw new ActivePrayerLimitError(
        `This device already has ${MAX_ACTIVE_PRAYERS_PER_DEVICE} active prayer requests. Mark one as answered or delete an older request first.`,
      );
    }

    const recentByParticipant = requests.filter((req) => {
      if (!this.isOwnedByCurrent(req, participantId, deviceId)) {
        return false;
      }
      const createdAtMs = new Date(req.createdAt).getTime();
      return Number.isFinite(createdAtMs) && now - createdAtMs <= RATE_LIMIT_WINDOW_MS;
    });

    if (recentByParticipant.length >= RATE_LIMIT_MAX_SUBMISSIONS) {
      throw new RateLimitError(
        'You have shared several prayer requests recently. Please pause for a few minutes before sharing another.',
      );
    }

    const dailyByParticipant = requests.filter((req) => {
      if (!this.isOwnedByCurrent(req, participantId, deviceId)) {
        return false;
      }
      const createdAtMs = new Date(req.createdAt).getTime();
      return (
        Number.isFinite(createdAtMs) && now - createdAtMs <= 24 * 60 * 60 * 1000
      );
    });

    if (dailyByParticipant.length >= DAILY_RATE_LIMIT_MAX_SUBMISSIONS) {
      throw new RateLimitError(
        'You have reached the daily prayer request limit. Please try again tomorrow.',
      );
    }

    const hasRecentDuplicate = recentByParticipant.some((req) => {
      const createdAtMs = new Date(req.createdAt).getTime();
      return (
        now - createdAtMs <= DUPLICATE_WINDOW_MS &&
        normalizeForDuplicateCheck(req.content) === normalizedContent
      );
    });

    if (hasRecentDuplicate) {
      throw new DuplicatePrayerError(
        'This prayer request was already shared a moment ago. Please visit the Prayer Wall to see it.',
      );
    }

    const timestamp = new Date(now).toISOString();
    const newRequest: PrayerRequest = {
      id: generateId('prayer'),
      displayName: parsed.data.isAnonymous
        ? null
        : sanitizeSingleLine(parsed.data.displayName ?? ''),
      isAnonymous: parsed.data.isAnonymous,
      content: sanitizeText(parsed.data.content),
      category: parsed.data.category,
      status: 'active',
      createdAt: timestamp,
      updatedAt: timestamp,
      answeredAt: null,
      praiseNote: null,
      authorParticipantId: participantId,
      deviceId,
    };

    this.writeJson(STORAGE_KEYS.requests, [newRequest, ...requests]);

    return this.toView(
      newRequest,
      this.readAcknowledgments(),
      this.readEncouragements(),
      this.readSaved(),
      this.readReports(),
      participantId,
      deviceId,
    );
  }

  async markPrayerAnswered(input: MarkPrayerAnsweredInput): Promise<PrayerRequestView> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests();
    const target = requests.find((req) => req.id === input.prayerRequestId);

    if (!target || !this.isOwnedByCurrent(target, participantId, deviceId)) {
      throw new Error('You can only mark your own prayer requests as answered.');
    }

    if (target.status !== 'answered') {
      const answeredCount = requests.filter(
        (req) =>
          req.status === 'answered' &&
          this.isOwnedByCurrent(req, participantId, deviceId),
      ).length;
      if (answeredCount >= MAX_ANSWERED_PRAYERS_PER_DEVICE) {
        throw new Error(
          `You have ${MAX_ANSWERED_PRAYERS_PER_DEVICE} saved answered prayers. Please permanently delete an older answered prayer to free space.`,
        );
      }
    }

    const cleanedNote = input.praiseNote ? sanitizeText(input.praiseNote) : '';
    if (cleanedNote.length > MAX_PRAISE_NOTE_LENGTH) {
      throw new Error(
        `Please keep your gratitude note within ${MAX_PRAISE_NOTE_LENGTH} characters.`,
      );
    }

    const nowIso = new Date().toISOString();
    const updated: PrayerRequest = {
      ...target,
      status: 'answered',
      answeredAt: target.answeredAt ?? nowIso,
      praiseNote: cleanedNote || null,
      updatedAt: nowIso,
    };

    const nextRequests = requests.map((req) =>
      req.id === updated.id ? updated : req,
    );
    this.writeJson(STORAGE_KEYS.requests, nextRequests);

    return this.toView(
      updated,
      this.readAcknowledgments(),
      this.readEncouragements(),
      this.readSaved(),
      this.readReports(),
      participantId,
      deviceId,
    );
  }

  async deletePrayerPermanently(prayerRequestId: string): Promise<void> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests();
    const target = requests.find((req) => req.id === prayerRequestId);

    if (!target || !this.isOwnedByCurrent(target, participantId, deviceId)) {
      throw new Error('You can only delete your own prayer requests.');
    }

    // Hard delete request and cascade removal of all associated child records.
    this.writeJson(
      STORAGE_KEYS.requests,
      requests.filter((req) => req.id !== prayerRequestId),
    );
    this.writeJson(
      STORAGE_KEYS.acknowledgments,
      this.readAcknowledgments().filter(
        (ack) => ack.prayerRequestId !== prayerRequestId,
      ),
    );
    this.writeJson(
      STORAGE_KEYS.encouragements,
      this.readEncouragements().filter(
        (enc) => enc.prayerRequestId !== prayerRequestId,
      ),
    );
    this.writeJson(
      STORAGE_KEYS.savedPrayers,
      this.readSaved().filter((entry) => entry.prayerRequestId !== prayerRequestId),
    );
    this.writeJson(
      STORAGE_KEYS.reports,
      this.readReports().filter(
        (report) => report.prayerRequestId !== prayerRequestId,
      ),
    );
  }

  async toggleAcknowledgment(
    prayerRequestId: string,
  ): Promise<ToggleAcknowledgmentResult> {
    const requests = this.readRequests();
    const exists = requests.some(
      (req) => req.id === prayerRequestId && req.status === 'active',
    );
    if (!exists) {
      throw new Error('This prayer request could not be found.');
    }

    const participantId = this.getParticipantId();
    const acknowledgments = this.readAcknowledgments();
    const existingEntries = acknowledgments.filter(
      (ack) =>
        ack.prayerRequestId === prayerRequestId &&
        ack.participantId === participantId,
    );

    let nextAcknowledgments: PrayerAcknowledgment[];
    let hasPrayed: boolean;

    if (existingEntries.length > 0) {
      nextAcknowledgments = acknowledgments.filter(
        (ack) =>
          !(
            ack.prayerRequestId === prayerRequestId &&
            ack.participantId === participantId
          ),
      );
      hasPrayed = false;
    } else {
      nextAcknowledgments = [
        ...acknowledgments,
        {
          id: generateId('ack'),
          prayerRequestId,
          participantId,
          createdAt: new Date().toISOString(),
        },
      ];
      hasPrayed = true;
    }

    this.writeJson(STORAGE_KEYS.acknowledgments, nextAcknowledgments);

    const uniqueCount = new Set(
      nextAcknowledgments
        .filter((ack) => ack.prayerRequestId === prayerRequestId)
        .map((ack) => ack.participantId),
    ).size;

    return {
      prayingCount: uniqueCount,
      hasPrayed,
    };
  }

  async setEncouragement(
    prayerRequestId: string,
    message: EncouragementMessage | null,
  ): Promise<SetEncouragementResult> {
    const requests = this.readRequests();
    const exists = requests.some(
      (req) => req.id === prayerRequestId && req.status === 'active',
    );
    if (!exists) {
      throw new Error('This prayer request could not be found.');
    }

    const participantId = this.getParticipantId();
    const filtered = this.readEncouragements().filter(
      (entry) =>
        !(
          entry.prayerRequestId === prayerRequestId &&
          entry.participantId === participantId
        ),
    );

    const nextEncouragements =
      message === null
        ? filtered
        : [
            ...filtered,
            {
              id: generateId('enc'),
              prayerRequestId,
              participantId,
              message,
              createdAt: new Date().toISOString(),
            },
          ];

    this.writeJson(STORAGE_KEYS.encouragements, nextEncouragements);
    return summarizeEncouragements(prayerRequestId, nextEncouragements, participantId);
  }

  async reportPrayer(input: CreateModerationReportInput): Promise<ReportPrayerResult> {
    const parsed = moderationReportSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? 'Please review your report and try again.',
      );
    }

    const requests = this.readRequests();
    const exists = requests.some(
      (req) => req.id === parsed.data.prayerRequestId && req.status === 'active',
    );
    if (!exists) {
      throw new Error('This prayer request could not be found.');
    }

    const participantId = this.getParticipantId();
    const reports = this.readReports();
    const alreadyReported = reports.some(
      (report) =>
        report.prayerRequestId === parsed.data.prayerRequestId &&
        report.reporterId === participantId,
    );
    if (alreadyReported) {
      throw new Error('You have already reported this prayer request.');
    }

    const now = Date.now();
    const recentReports = reports.filter((report) => {
      if (report.reporterId !== participantId) {
        return false;
      }
      const createdAtMs = new Date(report.createdAt).getTime();
      return Number.isFinite(createdAtMs) && now - createdAtMs <= 60 * 60 * 1000;
    });

    if (recentReports.length >= REPORT_RATE_LIMIT_MAX_PER_HOUR) {
      throw new RateLimitError(
        'You have submitted several reports recently. Please wait before submitting another.',
      );
    }

    const newReport: ModerationReport = {
      id: generateId('report'),
      prayerRequestId: parsed.data.prayerRequestId,
      reporterId: participantId,
      reason: parsed.data.reason,
      details: parsed.data.details ? parsed.data.details : null,
      status: 'open',
      createdAt: new Date(now).toISOString(),
    };

    this.writeJson(STORAGE_KEYS.reports, [newReport, ...reports]);
    return { reported: true };
  }

  async toggleSaved(prayerRequestId: string): Promise<ToggleSavedResult> {
    const requests = this.readRequests();
    const exists = requests.some(
      (req) => req.id === prayerRequestId && req.status === 'active',
    );
    if (!exists) {
      throw new Error('This prayer request could not be found.');
    }

    const participantId = this.getParticipantId();
    const savedPrayers = this.readSaved();
    const existing = savedPrayers.find(
      (entry) =>
        entry.prayerRequestId === prayerRequestId &&
        entry.participantId === participantId,
    );

    let nextSaved: SavedPrayer[];
    let result: ToggleSavedResult;

    if (existing) {
      nextSaved = savedPrayers.filter(
        (entry) =>
          !(
            entry.prayerRequestId === prayerRequestId &&
            entry.participantId === participantId
          ),
      );
      result = { isSaved: false, savedAt: null };
    } else {
      const createdAt = new Date().toISOString();
      nextSaved = [
        ...savedPrayers,
        {
          id: generateId('saved'),
          prayerRequestId,
          participantId,
          createdAt,
        },
      ];
      result = { isSaved: true, savedAt: createdAt };
    }

    this.writeJson(STORAGE_KEYS.savedPrayers, nextSaved);
    return result;
  }

  async listSavedPrayers(): Promise<PrayerRequestView[]> {
    const participantId = this.getParticipantId();
    const deviceId = this.getCurrentDeviceId();
    const requests = this.readRequests().filter((req) => req.status === 'active');
    const acknowledgments = this.readAcknowledgments();
    const encouragements = this.readEncouragements();
    const reports = this.readReports();
    const savedPrayers = this.readSaved().filter(
      (entry) => entry.participantId === participantId,
    );

    const requestMap = new Map(requests.map((req) => [req.id, req]));

    return savedPrayers
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((entry) => requestMap.get(entry.prayerRequestId))
      .filter((req): req is PrayerRequest => Boolean(req))
      .map((req) =>
        this.toView(
          req,
          acknowledgments,
          encouragements,
          savedPrayers,
          reports,
          participantId,
          deviceId,
        ),
      );
  }
}

export const prayerRepository: PrayerRepository = new LocalStoragePrayerRepository();
