import type {
  CreateModerationReportInput,
  CreatePrayerInput,
  EncouragementMessage,
  MarkPrayerAnsweredInput,
  PrayerRequestView,
} from '@/types/prayer';

export interface ToggleAcknowledgmentResult {
  prayingCount: number;
  hasPrayed: boolean;
}

export interface ToggleSavedResult {
  isSaved: boolean;
  savedAt: string | null;
}

export interface SetEncouragementResult {
  encouragements: Record<EncouragementMessage, number>;
  totalEncouragements: number;
  myEncouragement: EncouragementMessage | null;
}

export interface ReportPrayerResult {
  reported: true;
}

export interface PrayerSnapshot {
  prayers: PrayerRequestView[];
  answeredPrayers: PrayerRequestView[];
  savedOrderIds: string[];
  myPrayers: PrayerRequestView[];
}

export type LiveSyncStatus = 'live' | 'connecting' | 'polling';

/**
 * Abstract data-access contract for Selah prayer requests.
 *
 * Isolating persistence behind this interface allows the localStorage MVP
 * adapter to be swapped for a Supabase / PostgreSQL implementation without
 * rewriting UI components or hooks.
 */
export interface PrayerRepository {
  getParticipantId(): string;
  listPrayers(): Promise<PrayerRequestView[]>;
  listAnsweredPrayers(limit?: number): Promise<PrayerRequestView[]>;
  listMyPrayers(): Promise<PrayerRequestView[]>;
  getPrayerById(id: string): Promise<PrayerRequestView | null>;
  createPrayer(input: CreatePrayerInput): Promise<PrayerRequestView>;
  markPrayerAnswered(input: MarkPrayerAnsweredInput): Promise<PrayerRequestView>;
  deletePrayerPermanently(prayerRequestId: string): Promise<void>;
  toggleAcknowledgment(prayerRequestId: string): Promise<ToggleAcknowledgmentResult>;
  toggleSaved(prayerRequestId: string): Promise<ToggleSavedResult>;
  setEncouragement(
    prayerRequestId: string,
    message: EncouragementMessage | null,
  ): Promise<SetEncouragementResult>;
  reportPrayer(input: CreateModerationReportInput): Promise<ReportPrayerResult>;
  listSavedPrayers(): Promise<PrayerRequestView[]>;
  loadSnapshot?(): Promise<PrayerSnapshot>;
  subscribeToChanges?(
    onChange: () => void,
    onStatusChange?: (status: LiveSyncStatus) => void,
  ): () => void;
}
