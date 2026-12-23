import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DUPLICATE_WINDOW_MS,
  MAX_ACTIVE_PRAYERS_PER_DEVICE,
  MAX_ANSWERED_PRAYERS_PER_DEVICE,
  MAX_PRAISE_NOTE_LENGTH,
  PUBLIC_ANSWERED_PRAYERS_LIMIT,
  RATE_LIMIT_MAX_SUBMISSIONS,
  RATE_LIMIT_WINDOW_MS,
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
  PrayerCategory,
  PrayerRequestView,
  PrayerStatus,
} from '@/types/prayer';
import {
  ActivePrayerLimitError,
  DuplicatePrayerError,
  RateLimitError,
} from './localStoragePrayerRepository';
import type {
  LiveSyncStatus,
  PrayerRepository,
  PrayerSnapshot,
  ReportPrayerResult,
  SetEncouragementResult,
  ToggleAcknowledgmentResult,
  ToggleSavedResult,
} from './prayerRepository';

interface PrayerRequestRow {
  id: string;
  display_name: string | null;
  is_anonymous: boolean;
  content: string;
  category: PrayerCategory;
  status: PrayerStatus;
  answered_at?: string | null;
  praise_note?: string | null;
  created_at: string;
  updated_at: string;
}

interface AcknowledgmentRow {
  prayer_request_id: string;
  participant_id: string;
}

interface EncouragementRow {
  prayer_request_id: string;
  participant_id: string;
  message: EncouragementMessage;
}

interface SavedPrayerRow {
  prayer_request_id: string;
  created_at: string;
}

interface ReportRow {
  prayer_request_id: string;
}

interface OwnedIdRow {
  id: string;
}

const PUBLIC_SELECT_COLUMNS =
  'id, display_name, is_anonymous, content, category, status, created_at, updated_at';

const MY_SELECT_COLUMNS =
  'id, display_name, is_anonymous, content, category, status, answered_at, praise_note, created_at, updated_at';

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
  rows: EncouragementRow[],
  participantId: string | null,
): SetEncouragementResult {
  const counts = createEmptyEncouragementCounts();
  const seen = new Set<string>();
  let myEncouragement: EncouragementMessage | null = null;

  for (const row of rows) {
    if (row.prayer_request_id !== prayerRequestId || seen.has(row.participant_id)) {
      continue;
    }
    seen.add(row.participant_id);
    counts[row.message] = (counts[row.message] ?? 0) + 1;
    if (participantId && row.participant_id === participantId) {
      myEncouragement = row.message;
    }
  }

  return {
    encouragements: counts,
    totalEncouragements: seen.size,
    myEncouragement,
  };
}

function isMissingRelationError(error: { message?: string; code?: string } | null): boolean {
  if (!error) {
    return false;
  }
  const message = (error.message ?? '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    message.includes('does not exist') ||
    message.includes('could not find the table')
  );
}

function isMissingDeviceIdColumnError(error: { message?: string; code?: string } | null): boolean {
  if (!error) {
    return false;
  }
  const msg = (error.message ?? '').toLowerCase();
  return (
    (error.code === 'PGRST204' || error.code === '42703') &&
    msg.includes('device_id')
  );
}

function formatSupabaseError(error: { message?: string; code?: string }): Error {
  const rawMessage = error.message ?? '';
  const message = rawMessage.toLowerCase();

  if (
    message.includes('anonymous sign-ins are disabled') ||
    message.includes('anonymous_provider_disabled')
  ) {
    return new Error(
      "Anonymous sign-ins are disabled in Supabase. Enable 'Allow anonymous sign-ins' under Authentication → Sign In / Providers.",
    );
  }
  if (rawMessage.includes('ACTIVE_LIMIT_EXCEEDED')) {
    return new ActivePrayerLimitError(
      `This device already has ${MAX_ACTIVE_PRAYERS_PER_DEVICE} active prayer requests. Mark one as answered or delete an older request first.`,
    );
  }
  if (rawMessage.includes('ANSWERED_LIMIT_EXCEEDED')) {
    return new Error(
      `You have ${MAX_ANSWERED_PRAYERS_PER_DEVICE} saved answered prayers. Please permanently delete an older answered prayer to free space.`,
    );
  }
  if (rawMessage.includes('WALL_CAPACITY_REACHED')) {
    return new Error(
      'The prayer wall has reached its current storage limit. Please contact the site administrators.',
    );
  }
  if (rawMessage.includes('SPAM_BLOCKED')) {
    return new Error('Prayer requests cannot contain multiple web links.');
  }
  if (rawMessage.includes('RATE_LIMIT_EXCEEDED')) {
    return new RateLimitError(
      'You have shared several prayer requests recently. Please pause a few minutes before sharing another.',
    );
  }
  if (rawMessage.includes('DUPLICATE_PRAYER')) {
    return new DuplicatePrayerError(
      'This prayer request was already shared a moment ago. Please visit the Prayer Wall to see it.',
    );
  }
  if (rawMessage.includes('REPORT_RATE_LIMIT')) {
    return new RateLimitError(
      'You have submitted several reports recently. Please wait before submitting another.',
    );
  }
  if (error.code === '23505') {
    return new Error('You have already submitted this action.');
  }
  if (error.code === '42501') {
    return new Error(
      'Database permissions need an update. Run the latest supabase/schema.sql in your Supabase SQL Editor.',
    );
  }
  if (error.code === 'PGRST204' || error.code === '42703' || isMissingRelationError(error)) {
    return new Error(
      'Database schema needs an update. Run the latest supabase/schema.sql in your Supabase SQL Editor.',
    );
  }
  return new Error(rawMessage || 'Unable to reach the prayer database right now.');
}

interface RecentSubmission {
  normalizedContent: string;
  createdAtMs: number;
}

/**
 * Production persistence adapter backed by Supabase (PostgreSQL + RLS + triggers).
 * Public queries deliberately omit author_id and device_id so anonymous posts
 * cannot be correlated in network responses.
 */
export class SupabasePrayerRepository implements PrayerRepository {
  private readonly client: SupabaseClient;
  private cachedParticipantId: string | null = null;
  private authPromise: Promise<string> | null = null;
  private recentSubmissions: RecentSubmission[] = [];
  private inFlightSnapshot: Promise<PrayerSnapshot> | null = null;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  getParticipantId(): string {
    return this.cachedParticipantId ?? 'pending-anonymous-session';
  }

  private async getCurrentParticipantId(): Promise<string | null> {
    if (this.cachedParticipantId) {
      return this.cachedParticipantId;
    }
    const { data, error } = await this.client.auth.getSession();
    if (error || !data.session?.user?.id) {
      return null;
    }
    this.cachedParticipantId = data.session.user.id;
    return this.cachedParticipantId;
  }

  private async ensureParticipantId(): Promise<string> {
    const existing = await this.getCurrentParticipantId();
    if (existing) {
      return existing;
    }

    if (!this.authPromise) {
      this.authPromise = (async () => {
        const { data, error } = await this.client.auth.signInAnonymously();
        if (error) {
          throw formatSupabaseError(error);
        }
        const userId = data.user?.id ?? data.session?.user?.id;
        if (!userId) {
          throw new Error('Could not establish a private prayer session. Please try again.');
        }
        this.cachedParticipantId = userId;
        return userId;
      })().finally(() => {
        this.authPromise = null;
      });
    }

    return this.authPromise;
  }

  private mapToView(
    row: PrayerRequestRow,
    acknowledgments: AcknowledgmentRow[],
    encouragements: EncouragementRow[],
    savedRows: SavedPrayerRow[],
    reportRows: ReportRow[],
    ownedIds: Set<string>,
    participantId: string | null,
  ): PrayerRequestView {
    const uniquePrayers = new Set(
      acknowledgments
        .filter((ack) => ack.prayer_request_id === row.id)
        .map((ack) => ack.participant_id),
    );
    const savedEntry = savedRows.find((entry) => entry.prayer_request_id === row.id);
    const encSummary = summarizeEncouragements(row.id, encouragements, participantId);
    const hasReported = reportRows.some((report) => report.prayer_request_id === row.id);

    const isMine = ownedIds.has(row.id);

    return {
      id: row.id,
      displayName: row.is_anonymous ? null : row.display_name,
      isAnonymous: row.is_anonymous,
      content: row.content,
      category: row.category,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      answeredAt: row.answered_at ?? null,
      praiseNote: row.praise_note ?? null,
      // Privacy by design: only the prayer's author receives prayer support counts
      prayingCount: isMine ? uniquePrayers.size : 0,
      hasPrayed: participantId ? uniquePrayers.has(participantId) : false,
      isSaved: Boolean(savedEntry),
      savedAt: savedEntry ? savedEntry.created_at : null,
      ...encSummary,
      hasReported,
      isMine,
    };
  }

  private async fetchMyReports(
    participantId: string | null,
    prayerRequestIds?: string[],
  ): Promise<ReportRow[]> {
    if (!participantId) {
      return [];
    }
    let query = this.client
      .from('moderation_reports')
      .select('prayer_request_id')
      .eq('reporter_id', participantId);

    if (prayerRequestIds && prayerRequestIds.length > 0) {
      query = query.in('prayer_request_id', prayerRequestIds);
    }

    const { data, error } = await query;
    if (error) {
      return [];
    }
    return (data ?? []) as ReportRow[];
  }

  private async fetchMyOwnedIds(participantId: string | null): Promise<Set<string>> {
    if (!participantId) {
      return new Set();
    }
    const { data, error } = await this.client
      .from('prayer_requests')
      .select('id')
      .eq('author_id', participantId);

    if (error) {
      return new Set();
    }
    return new Set(((data ?? []) as OwnedIdRow[]).map((row) => row.id));
  }

  async listPrayers(): Promise<PrayerRequestView[]> {
    const participantId = await this.getCurrentParticipantId();

    const [requestsRes, acksRes, encRes, savedRes, reportRows, ownedIds] =
      await Promise.all([
        this.client
          .from('prayer_requests')
          .select(PUBLIC_SELECT_COLUMNS)
          .eq('status', 'active')
          .order('created_at', { ascending: false }),
        participantId
          ? this.client
              .from('prayer_acknowledgments')
              .select('prayer_request_id, participant_id')
          : Promise.resolve({ data: [] as AcknowledgmentRow[], error: null }),
        this.client
          .from('prayer_encouragements')
          .select('prayer_request_id, participant_id, message'),
        participantId
          ? this.client
              .from('saved_prayers')
              .select('prayer_request_id, created_at')
              .eq('participant_id', participantId)
          : Promise.resolve({ data: [] as SavedPrayerRow[], error: null }),
        this.fetchMyReports(participantId),
        this.fetchMyOwnedIds(participantId),
      ]);

    if (requestsRes.error) {
      throw formatSupabaseError(requestsRes.error);
    }
    if (acksRes.error) {
      throw formatSupabaseError(acksRes.error);
    }
    if (encRes.error) {
      throw formatSupabaseError(encRes.error);
    }
    if (savedRes.error) {
      throw formatSupabaseError(savedRes.error);
    }

    const requestRows = (requestsRes.data ?? []) as PrayerRequestRow[];
    const ackRows = (acksRes.data ?? []) as AcknowledgmentRow[];
    const encRows = (encRes.data ?? []) as EncouragementRow[];
    const savedRows = (savedRes.data ?? []) as SavedPrayerRow[];

    return requestRows.map((row) =>
      this.mapToView(row, ackRows, encRows, savedRows, reportRows, ownedIds, participantId),
    );
  }

  async listMyPrayers(): Promise<PrayerRequestView[]> {
    const participantId = await this.getCurrentParticipantId();
    if (!participantId) {
      return [];
    }

    // Attempt full select including answered_at / praise_note; fall back if older schema
    const primaryRes = await this.client
      .from('prayer_requests')
      .select(MY_SELECT_COLUMNS)
      .eq('author_id', participantId)
      .in('status', ['active', 'answered'])
      .order('created_at', { ascending: false });

    let rows: PrayerRequestRow[];
    if (primaryRes.error?.code === '42703') {
      const fallbackRes = await this.client
        .from('prayer_requests')
        .select(PUBLIC_SELECT_COLUMNS)
        .eq('author_id', participantId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });
      if (fallbackRes.error) {
        throw formatSupabaseError(fallbackRes.error);
      }
      rows = (fallbackRes.data ?? []) as PrayerRequestRow[];
    } else {
      if (primaryRes.error) {
        throw formatSupabaseError(primaryRes.error);
      }
      rows = (primaryRes.data ?? []) as PrayerRequestRow[];
    }

    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map((row) => row.id);
    const ownedIds = new Set(ids);

    const [acksRes, encRes, savedRes, reportRows] = await Promise.all([
      this.client
        .from('prayer_acknowledgments')
        .select('prayer_request_id, participant_id')
        .in('prayer_request_id', ids),
      this.client
        .from('prayer_encouragements')
        .select('prayer_request_id, participant_id, message')
        .in('prayer_request_id', ids),
      this.client
        .from('saved_prayers')
        .select('prayer_request_id, created_at')
        .eq('participant_id', participantId)
        .in('prayer_request_id', ids),
      this.fetchMyReports(participantId, ids),
    ]);

    if (acksRes.error) {
      throw formatSupabaseError(acksRes.error);
    }
    if (encRes.error) {
      throw formatSupabaseError(encRes.error);
    }
    if (savedRes.error) {
      throw formatSupabaseError(savedRes.error);
    }

    return rows.map((row) =>
      this.mapToView(
        row,
        (acksRes.data ?? []) as AcknowledgmentRow[],
        (encRes.data ?? []) as EncouragementRow[],
        (savedRes.data ?? []) as SavedPrayerRow[],
        reportRows,
        ownedIds,
        participantId,
      ),
    );
  }

  async getPrayerById(id: string): Promise<PrayerRequestView | null> {
    const participantId = await this.getCurrentParticipantId();

    const { data, error } = await this.client
      .from('prayer_requests')
      .select(PUBLIC_SELECT_COLUMNS)
      .eq('id', id)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      throw formatSupabaseError(error);
    }
    if (!data) {
      return null;
    }

    const [acksRes, encRes, savedRes, reportRows, ownedIds] = await Promise.all([
      participantId
        ? this.client
            .from('prayer_acknowledgments')
            .select('prayer_request_id, participant_id')
            .eq('prayer_request_id', id)
        : Promise.resolve({ data: [] as AcknowledgmentRow[], error: null }),
      this.client
        .from('prayer_encouragements')
        .select('prayer_request_id, participant_id, message')
        .eq('prayer_request_id', id),
      participantId
        ? this.client
            .from('saved_prayers')
            .select('prayer_request_id, created_at')
            .eq('prayer_request_id', id)
            .eq('participant_id', participantId)
        : Promise.resolve({ data: [] as SavedPrayerRow[], error: null }),
      this.fetchMyReports(participantId, [id]),
      this.fetchMyOwnedIds(participantId),
    ]);

    if (acksRes.error) {
      throw formatSupabaseError(acksRes.error);
    }
    if (encRes.error) {
      throw formatSupabaseError(encRes.error);
    }
    if (savedRes.error) {
      throw formatSupabaseError(savedRes.error);
    }

    return this.mapToView(
      data as PrayerRequestRow,
      (acksRes.data ?? []) as AcknowledgmentRow[],
      (encRes.data ?? []) as EncouragementRow[],
      (savedRes.data ?? []) as SavedPrayerRow[],
      reportRows,
      ownedIds,
      participantId,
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

    const now = Date.now();
    const normalizedContent = normalizeForDuplicateCheck(parsed.data.content);
    this.recentSubmissions = this.recentSubmissions.filter(
      (entry) => now - entry.createdAtMs <= RATE_LIMIT_WINDOW_MS,
    );

    if (this.recentSubmissions.length >= RATE_LIMIT_MAX_SUBMISSIONS) {
      throw new RateLimitError(
        'You have shared several prayer requests recently. Please pause for a few minutes before sharing another.',
      );
    }

    const isDuplicate = this.recentSubmissions.some(
      (entry) =>
        now - entry.createdAtMs <= DUPLICATE_WINDOW_MS &&
        entry.normalizedContent === normalizedContent,
    );
    if (isDuplicate) {
      throw new DuplicatePrayerError(
        'This prayer request was already shared a moment ago. Please visit the Prayer Wall to see it.',
      );
    }

    const participantId = await this.ensureParticipantId();
    const deviceId = getDeviceId();

    // Enforce per-session active cap even if DB triggers haven't been applied yet
    const activeOwnedRes = await this.client
      .from('prayer_requests')
      .select('id')
      .eq('author_id', participantId)
      .eq('status', 'active');

    if (
      !activeOwnedRes.error &&
      Array.isArray(activeOwnedRes.data) &&
      activeOwnedRes.data.length >= MAX_ACTIVE_PRAYERS_PER_DEVICE
    ) {
      throw new ActivePrayerLimitError(
        `This device already has ${MAX_ACTIVE_PRAYERS_PER_DEVICE} active prayer requests. Mark one as answered or delete an older request first.`,
      );
    }

    const sanitizedName = parsed.data.isAnonymous
      ? null
      : sanitizeSingleLine(parsed.data.displayName ?? '');
    const sanitizedContent = sanitizeText(parsed.data.content);

    if (import.meta.env.VITE_USE_SUBMIT_EDGE_FUNCTION === 'true') {
      const fnRes = await this.client.functions.invoke('submit-prayer', {
        body: {
          isAnonymous: parsed.data.isAnonymous,
          displayName: sanitizedName ?? '',
          category: parsed.data.category,
          content: sanitizedContent,
          website: parsed.data.website ?? '',
          deviceId,
        },
      });
      if (fnRes.error) {
        throw formatSupabaseError(fnRes.error);
      }
      const row = (fnRes.data as { data?: PrayerRequestRow } | null)?.data;
      if (!row) {
        throw new Error('Unable to share your prayer request right now.');
      }
      this.recentSubmissions.push({ normalizedContent, createdAtMs: now });
      return this.mapToView(row, [], [], [], [], new Set([row.id]), participantId);
    }

    const baseInsert = {
      display_name: sanitizedName,
      is_anonymous: parsed.data.isAnonymous,
      content: sanitizedContent,
      category: parsed.data.category,
      status: 'active' as const,
      author_id: participantId,
    };

    let insertRes = await this.client
      .from('prayer_requests')
      .insert({ ...baseInsert, device_id: deviceId })
      .select(PUBLIC_SELECT_COLUMNS)
      .single();

    // Compatibility fallback: if live DB hasn't run the device_id migration yet,
    // retry cleanly without device_id so church members can still submit prayers.
    if (isMissingDeviceIdColumnError(insertRes.error)) {
      insertRes = await this.client
        .from('prayer_requests')
        .insert(baseInsert)
        .select(PUBLIC_SELECT_COLUMNS)
        .single();
    }

    if (insertRes.error) {
      throw formatSupabaseError(insertRes.error);
    }

    const row = insertRes.data as PrayerRequestRow;
    this.recentSubmissions.push({ normalizedContent, createdAtMs: now });

    return this.mapToView(row, [], [], [], [], new Set([row.id]), participantId);
  }

  async markPrayerAnswered(input: MarkPrayerAnsweredInput): Promise<PrayerRequestView> {
    const cleanedNote = input.praiseNote ? sanitizeText(input.praiseNote) : '';
    if (cleanedNote.length > MAX_PRAISE_NOTE_LENGTH) {
      throw new Error(
        `Please keep your gratitude note within ${MAX_PRAISE_NOTE_LENGTH} characters.`,
      );
    }

    const participantId = await this.ensureParticipantId();
    const nowIso = new Date().toISOString();

    const { data, error } = await this.client
      .from('prayer_requests')
      .update({
        status: 'answered',
        answered_at: nowIso,
        praise_note: cleanedNote || null,
      })
      .eq('id', input.prayerRequestId)
      .eq('author_id', participantId)
      .select(MY_SELECT_COLUMNS)
      .single();

    if (error) {
      throw formatSupabaseError(error);
    }

    const row = data as PrayerRequestRow;
    const [acksRes, encRes, savedRes, reportRows] = await Promise.all([
      this.client
        .from('prayer_acknowledgments')
        .select('prayer_request_id, participant_id')
        .eq('prayer_request_id', row.id),
      this.client
        .from('prayer_encouragements')
        .select('prayer_request_id, participant_id, message')
        .eq('prayer_request_id', row.id),
      this.client
        .from('saved_prayers')
        .select('prayer_request_id, created_at')
        .eq('prayer_request_id', row.id)
        .eq('participant_id', participantId),
      this.fetchMyReports(participantId, [row.id]),
    ]);

    return this.mapToView(
      row,
      (acksRes.data ?? []) as AcknowledgmentRow[],
      (encRes.data ?? []) as EncouragementRow[],
      (savedRes.data ?? []) as SavedPrayerRow[],
      reportRows,
      new Set([row.id]),
      participantId,
    );
  }

  async deletePrayerPermanently(prayerRequestId: string): Promise<void> {
    const participantId = await this.ensureParticipantId();

    const { data, error } = await this.client
      .from('prayer_requests')
      .delete()
      .eq('id', prayerRequestId)
      .eq('author_id', participantId)
      .select('id');

    if (error) {
      throw formatSupabaseError(error);
    }
    if (!data || data.length === 0) {
      throw new Error(
        'Could not permanently delete this prayer request. Ensure the latest supabase/schema.sql has been run in your Supabase SQL Editor.',
      );
    }
  }

  async toggleAcknowledgment(
    prayerRequestId: string,
  ): Promise<ToggleAcknowledgmentResult> {
    const participantId = await this.ensureParticipantId();

    const existingRes = await this.client
      .from('prayer_acknowledgments')
      .select('id')
      .eq('prayer_request_id', prayerRequestId)
      .eq('participant_id', participantId)
      .maybeSingle();

    if (existingRes.error) {
      throw formatSupabaseError(existingRes.error);
    }

    let hasPrayed: boolean;
    if (existingRes.data) {
      const { error } = await this.client
        .from('prayer_acknowledgments')
        .delete()
        .eq('prayer_request_id', prayerRequestId)
        .eq('participant_id', participantId);
      if (error) {
        throw formatSupabaseError(error);
      }
      hasPrayed = false;
    } else {
      const { error } = await this.client
        .from('prayer_acknowledgments')
        .insert({
          prayer_request_id: prayerRequestId,
          participant_id: participantId,
        });
      if (error) {
        throw formatSupabaseError(error);
      }
      hasPrayed = true;
    }

    const { data: acks, error: countError } = await this.client
      .from('prayer_acknowledgments')
      .select('participant_id')
      .eq('prayer_request_id', prayerRequestId);

    if (countError) {
      throw formatSupabaseError(countError);
    }

    const uniqueCount = new Set(
      (acks ?? []).map((row) => (row as { participant_id: string }).participant_id),
    ).size;

    return { prayingCount: uniqueCount, hasPrayed };
  }

  async setEncouragement(
    prayerRequestId: string,
    message: EncouragementMessage | null,
  ): Promise<SetEncouragementResult> {
    const participantId = await this.ensureParticipantId();

    if (message === null) {
      const { error } = await this.client
        .from('prayer_encouragements')
        .delete()
        .eq('prayer_request_id', prayerRequestId)
        .eq('participant_id', participantId);
      if (error) {
        throw formatSupabaseError(error);
      }
    } else {
      const { error } = await this.client
        .from('prayer_encouragements')
        .upsert(
          {
            prayer_request_id: prayerRequestId,
            participant_id: participantId,
            message,
          },
          { onConflict: 'prayer_request_id,participant_id' },
        );
      if (error) {
        throw formatSupabaseError(error);
      }
    }

    const { data: rows, error: fetchError } = await this.client
      .from('prayer_encouragements')
      .select('prayer_request_id, participant_id, message')
      .eq('prayer_request_id', prayerRequestId);

    if (fetchError) {
      throw formatSupabaseError(fetchError);
    }

    return summarizeEncouragements(
      prayerRequestId,
      (rows ?? []) as EncouragementRow[],
      participantId,
    );
  }

  async reportPrayer(input: CreateModerationReportInput): Promise<ReportPrayerResult> {
    const parsed = moderationReportSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? 'Please review your report and try again.',
      );
    }

    const participantId = await this.ensureParticipantId();

    const { error } = await this.client.from('moderation_reports').insert({
      prayer_request_id: parsed.data.prayerRequestId,
      reporter_id: participantId,
      reason: parsed.data.reason,
      details: parsed.data.details ? parsed.data.details : null,
      status: 'open',
    });

    if (error) {
      if (error.code === '23505') {
        throw new Error('You have already reported this prayer request.');
      }
      throw formatSupabaseError(error);
    }

    return { reported: true };
  }

  async toggleSaved(prayerRequestId: string): Promise<ToggleSavedResult> {
    const participantId = await this.ensureParticipantId();

    const existingRes = await this.client
      .from('saved_prayers')
      .select('id, created_at')
      .eq('prayer_request_id', prayerRequestId)
      .eq('participant_id', participantId)
      .maybeSingle();

    if (existingRes.error) {
      throw formatSupabaseError(existingRes.error);
    }

    if (existingRes.data) {
      const { error } = await this.client
        .from('saved_prayers')
        .delete()
        .eq('prayer_request_id', prayerRequestId)
        .eq('participant_id', participantId);
      if (error) {
        throw formatSupabaseError(error);
      }
      return { isSaved: false, savedAt: null };
    }

    const { data: inserted, error } = await this.client
      .from('saved_prayers')
      .insert({
        prayer_request_id: prayerRequestId,
        participant_id: participantId,
      })
      .select('created_at')
      .single();

    if (error) {
      throw formatSupabaseError(error);
    }

    return {
      isSaved: true,
      savedAt: (inserted as { created_at: string }).created_at,
    };
  }

  async listAnsweredPrayers(
    limit: number = PUBLIC_ANSWERED_PRAYERS_LIMIT,
  ): Promise<PrayerRequestView[]> {
    const participantId = await this.getCurrentParticipantId();

    const answeredRes = await this.client
      .from('prayer_requests')
      .select(MY_SELECT_COLUMNS)
      .eq('status', 'answered')
      .order('answered_at', { ascending: false })
      .limit(limit);

    if (answeredRes.error?.code === '42703') {
      return [];
    }
    if (answeredRes.error) {
      throw formatSupabaseError(answeredRes.error);
    }

    const rows = (answeredRes.data ?? []) as PrayerRequestRow[];
    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map((row) => row.id);
    const [acksRes, encRes, savedRes, reportRows, ownedIds] = await Promise.all([
      this.client
        .from('prayer_acknowledgments')
        .select('prayer_request_id, participant_id')
        .in('prayer_request_id', ids),
      this.client
        .from('prayer_encouragements')
        .select('prayer_request_id, participant_id, message')
        .in('prayer_request_id', ids),
      participantId
        ? this.client
            .from('saved_prayers')
            .select('prayer_request_id, created_at')
            .eq('participant_id', participantId)
            .in('prayer_request_id', ids)
        : Promise.resolve({ data: [] as SavedPrayerRow[], error: null }),
      this.fetchMyReports(participantId, ids),
      this.fetchMyOwnedIds(participantId),
    ]);

    if (acksRes.error) {
      throw formatSupabaseError(acksRes.error);
    }
    if (encRes.error) {
      throw formatSupabaseError(encRes.error);
    }
    if (savedRes.error) {
      throw formatSupabaseError(savedRes.error);
    }

    return rows.map((row) =>
      this.mapToView(
        row,
        (acksRes.data ?? []) as AcknowledgmentRow[],
        (encRes.data ?? []) as EncouragementRow[],
        (savedRes.data ?? []) as SavedPrayerRow[],
        reportRows,
        ownedIds,
        participantId,
      ),
    );
  }

  async loadSnapshot(): Promise<PrayerSnapshot> {
    if (this.inFlightSnapshot) {
      return this.inFlightSnapshot;
    }

    const request = (async (): Promise<PrayerSnapshot> => {
      const participantId = await this.getCurrentParticipantId();

      const fetchPublicAnsweredRows = async (): Promise<{
        data: PrayerRequestRow[];
        error: { message?: string; code?: string } | null;
      }> => {
        const res = await this.client
          .from('prayer_requests')
          .select(MY_SELECT_COLUMNS)
          .eq('status', 'answered')
          .order('answered_at', { ascending: false })
          .limit(PUBLIC_ANSWERED_PRAYERS_LIMIT);

        if (res.error?.code === '42703') {
          return { data: [], error: null };
        }
        return {
          data: (res.data ?? []) as PrayerRequestRow[],
          error: res.error,
        };
      };

      const fetchMyRequestRows = async (): Promise<{
        data: PrayerRequestRow[];
        error: { message?: string; code?: string } | null;
      }> => {
        if (!participantId) {
          return { data: [], error: null };
        }
        const primaryRes = await this.client
          .from('prayer_requests')
          .select(MY_SELECT_COLUMNS)
          .eq('author_id', participantId)
          .in('status', ['active', 'answered'])
          .order('created_at', { ascending: false });

        if (primaryRes.error?.code === '42703') {
          const fallbackRes = await this.client
            .from('prayer_requests')
            .select(PUBLIC_SELECT_COLUMNS)
            .eq('author_id', participantId)
            .eq('status', 'active')
            .order('created_at', { ascending: false });
          return {
            data: (fallbackRes.data ?? []) as PrayerRequestRow[],
            error: fallbackRes.error,
          };
        }

        return {
          data: (primaryRes.data ?? []) as PrayerRequestRow[],
          error: primaryRes.error,
        };
      };

      const [
        requestsRes,
        answeredRes,
        acksRes,
        encRes,
        savedRes,
        reportRows,
        myRowsRes,
      ] = await Promise.all([
        this.client
          .from('prayer_requests')
          .select(PUBLIC_SELECT_COLUMNS)
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(150),
        fetchPublicAnsweredRows(),
        participantId
          ? this.client
              .from('prayer_acknowledgments')
              .select('prayer_request_id, participant_id')
          : Promise.resolve({ data: [] as AcknowledgmentRow[], error: null }),
        this.client
          .from('prayer_encouragements')
          .select('prayer_request_id, participant_id, message'),
        participantId
          ? this.client
              .from('saved_prayers')
              .select('prayer_request_id, created_at')
              .eq('participant_id', participantId)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] as SavedPrayerRow[], error: null }),
        this.fetchMyReports(participantId),
        fetchMyRequestRows(),
      ]);

      if (requestsRes.error) {
        throw formatSupabaseError(requestsRes.error);
      }
      if (answeredRes.error) {
        throw formatSupabaseError(answeredRes.error);
      }
      if (acksRes.error) {
        throw formatSupabaseError(acksRes.error);
      }
      if (encRes.error) {
        throw formatSupabaseError(encRes.error);
      }
      if (savedRes.error) {
        throw formatSupabaseError(savedRes.error);
      }
      if (myRowsRes.error) {
        throw formatSupabaseError(myRowsRes.error);
      }

      const activeRows = (requestsRes.data ?? []) as PrayerRequestRow[];
      const publicAnsweredRows = answeredRes.data;
      const ackRows = (acksRes.data ?? []) as AcknowledgmentRow[];
      const encRows = (encRes.data ?? []) as EncouragementRow[];
      const savedRows = (savedRes.data ?? []) as SavedPrayerRow[];
      const myRows = myRowsRes.data;
      const ownedIds = new Set(myRows.map((row) => row.id));

      return {
        prayers: activeRows.map((row) =>
          this.mapToView(
            row,
            ackRows,
            encRows,
            savedRows,
            reportRows,
            ownedIds,
            participantId,
          ),
        ),
        answeredPrayers: publicAnsweredRows.map((row) =>
          this.mapToView(
            row,
            ackRows,
            encRows,
            savedRows,
            reportRows,
            ownedIds,
            participantId,
          ),
        ),
        savedOrderIds: savedRows.map((row) => row.prayer_request_id),
        myPrayers: myRows.map((row) =>
          this.mapToView(
            row,
            ackRows,
            encRows,
            savedRows,
            reportRows,
            ownedIds,
            participantId,
          ),
        ),
      };
    })().finally(() => {
      this.inFlightSnapshot = null;
    });

    this.inFlightSnapshot = request;
    return request;
  }

  subscribeToChanges(
    onChange: () => void,
    onStatusChange?: (status: LiveSyncStatus) => void,
  ): () => void {
    if (typeof this.client.channel !== 'function') {
      onStatusChange?.('polling');
      return () => {};
    }

    onStatusChange?.('connecting');

    let debounceTimer: number | null = null;
    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        onChange();
      }, 150);
    };

    const channel = this.client
      .channel('selah-prayer-wall-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prayer_requests' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prayer_acknowledgments' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prayer_encouragements' },
        scheduleRefresh,
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          onStatusChange?.('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          onStatusChange?.('polling');
        }
      });

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      void this.client.removeChannel(channel);
    };
  }

  async listSavedPrayers(): Promise<PrayerRequestView[]> {
    const participantId = await this.getCurrentParticipantId();
    if (!participantId) {
      return [];
    }

    const savedRes = await this.client
      .from('saved_prayers')
      .select('prayer_request_id, created_at')
      .eq('participant_id', participantId)
      .order('created_at', { ascending: false });

    if (savedRes.error) {
      throw formatSupabaseError(savedRes.error);
    }

    const savedRows = (savedRes.data ?? []) as SavedPrayerRow[];
    if (savedRows.length === 0) {
      return [];
    }

    const savedIds = savedRows.map((row) => row.prayer_request_id);

    const [requestsRes, acksRes, encRes, reportRows, ownedIds] = await Promise.all([
      this.client
        .from('prayer_requests')
        .select(PUBLIC_SELECT_COLUMNS)
        .eq('status', 'active')
        .in('id', savedIds),
      this.client
        .from('prayer_acknowledgments')
        .select('prayer_request_id, participant_id')
        .in('prayer_request_id', savedIds),
      this.client
        .from('prayer_encouragements')
        .select('prayer_request_id, participant_id, message')
        .in('prayer_request_id', savedIds),
      this.fetchMyReports(participantId, savedIds),
      this.fetchMyOwnedIds(participantId),
    ]);

    if (requestsRes.error) {
      throw formatSupabaseError(requestsRes.error);
    }
    if (acksRes.error) {
      throw formatSupabaseError(acksRes.error);
    }
    if (encRes.error) {
      throw formatSupabaseError(encRes.error);
    }

    const requestMap = new Map(
      ((requestsRes.data ?? []) as PrayerRequestRow[]).map((row) => [row.id, row]),
    );
    const ackRows = (acksRes.data ?? []) as AcknowledgmentRow[];
    const encRows = (encRes.data ?? []) as EncouragementRow[];

    return savedRows
      .map((entry) => requestMap.get(entry.prayer_request_id))
      .filter((row): row is PrayerRequestRow => Boolean(row))
      .map((row) =>
        this.mapToView(row, ackRows, encRows, savedRows, reportRows, ownedIds, participantId),
      );
  }
}
