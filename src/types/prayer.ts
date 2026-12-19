import type {
  EncouragementOption,
  PrayerCategoryConstant,
  ReportReasonValue,
} from '@/lib/constants';

export type PrayerCategory = PrayerCategoryConstant;

export type PrayerFilterCategory = 'All' | PrayerCategory;

export type PrayerSortOption = 'newest' | 'needs-prayer' | 'most-prayed';

export type PrayerStatus = 'active' | 'answered' | 'archived' | 'removed';

export type EncouragementMessage = EncouragementOption;

export type ModerationReportReason = ReportReasonValue;

export type ModerationReportStatus = 'open' | 'reviewed' | 'dismissed' | 'actioned';

export interface PrayerRequest {
  id: string;
  displayName: string | null;
  isAnonymous: boolean;
  content: string;
  category: PrayerCategory;
  status: PrayerStatus;
  createdAt: string;
  updatedAt: string;
  answeredAt?: string | null;
  praiseNote?: string | null;
  /**
   * Optional opaque participant/device references used solely for rate-limiting,
   * ownership checks, and per-device caps. Never exposed in public UI.
   */
  authorParticipantId?: string;
  deviceId?: string;
}

export interface PrayerAcknowledgment {
  id: string;
  prayerRequestId: string;
  participantId: string;
  createdAt: string;
}

export interface PrayerEncouragement {
  id: string;
  prayerRequestId: string;
  participantId: string;
  message: EncouragementMessage;
  createdAt: string;
}

export interface SavedPrayer {
  id: string;
  prayerRequestId: string;
  participantId: string;
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  prayerRequestId: string;
  reporterId: string;
  reason: ModerationReportReason;
  details: string | null;
  status: ModerationReportStatus;
  createdAt: string;
}

export interface CreateModerationReportInput {
  prayerRequestId: string;
  reason: ModerationReportReason;
  details?: string;
}

export interface MarkPrayerAnsweredInput {
  prayerRequestId: string;
  praiseNote?: string;
}

export interface PrayerRequestView {
  id: string;
  displayName: string | null;
  isAnonymous: boolean;
  content: string;
  category: PrayerCategory;
  status: PrayerStatus;
  createdAt: string;
  updatedAt: string;
  answeredAt: string | null;
  praiseNote: string | null;
  prayingCount: number;
  hasPrayed: boolean;
  isSaved: boolean;
  savedAt: string | null;
  encouragements: Record<EncouragementMessage, number>;
  totalEncouragements: number;
  myEncouragement: EncouragementMessage | null;
  hasReported: boolean;
  isMine: boolean;
}

export interface CreatePrayerInput {
  displayName?: string;
  isAnonymous: boolean;
  content: string;
  category: PrayerCategory;
  /** Silent honeypot field intended to stay empty for human submissions. */
  website?: string;
}
