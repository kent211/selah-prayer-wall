import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Flag,
  HandHeart,
  Lock,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CATEGORY_TONES } from '@/lib/constants';
import { cn, formatFullDate, formatRelativeDate } from '@/lib/utils';
import type { PrayerRequestView } from '@/types/prayer';

const ReportPrayerDialog = lazy(() =>
  import('@/features/moderation/components/ReportPrayerDialog').then((module) => ({
    default: module.ReportPrayerDialog,
  })),
);

const MarkAnsweredDialog = lazy(() =>
  import('@/features/my-prayers/components/MarkAnsweredDialog').then((module) => ({
    default: module.MarkAnsweredDialog,
  })),
);

const DeletePrayerDialog = lazy(() =>
  import('@/features/my-prayers/components/DeletePrayerDialog').then((module) => ({
    default: module.DeletePrayerDialog,
  })),
);

interface PrayerDetailContentProps {
  prayer: PrayerRequestView;
  onTogglePraying: (id: string) => void;
  onToggleSave: (id: string) => void;
  showDirectLink?: boolean;
  onNavigateAway?: () => void;
}

export function PrayerDetailContent({
  prayer,
  onTogglePraying,
  onToggleSave,
  showDirectLink = false,
  onNavigateAway,
}: PrayerDetailContentProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [markOpen, setMarkOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const authorLabel = prayer.isAnonymous
    ? 'Anonymous'
    : prayer.displayName ?? 'Anonymous';
  const isAnswered = prayer.status === 'answered';

  return (
    <div className="space-y-6">
      {/* Header Metadata */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {prayer.isAnonymous ? (
              <span className="inline-flex items-center gap-1.5 text-base font-medium italic text-muted-foreground">
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                {authorLabel}
              </span>
            ) : (
              <span className="text-base font-semibold text-foreground">
                {authorLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            <time dateTime={prayer.createdAt}>
              {formatFullDate(prayer.createdAt)}
            </time>
            <span aria-hidden="true"> &middot; </span>
            <span>{formatRelativeDate(prayer.createdAt)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={CATEGORY_TONES[prayer.category]}
            className="px-3 py-1 text-xs"
          >
            {prayer.category}
          </Badge>
          {isAnswered ? (
            <Badge variant="leaf" className="px-3 py-1 text-xs">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Answered
            </Badge>
          ) : null}
        </div>
      </div>

      {/* Full Prayer Text */}
      <div className="rounded-xl border border-border bg-surface-subtle/50 p-5 sm:p-6">
        <p className="whitespace-pre-line break-words text-[1.02rem] leading-[1.78] text-foreground">
          {prayer.content}
        </p>
      </div>

      {isAnswered && prayer.praiseNote ? (
        <div className="rounded-xl border border-leaf/25 bg-leaf-soft/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-leaf-foreground">
            Gratitude note
          </p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">
            {prayer.praiseNote}
          </p>
        </div>
      ) : null}

      {/* Author-only private support count (when 1+) or calm non-ranking note */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        {prayer.isMine ? (
          prayer.prayingCount > 0 ? (
            <p className="inline-flex flex-wrap items-center gap-2 font-medium text-[#226B6C]">
              <HandHeart className="h-4 w-4 shrink-0 text-[#56AAAA]" aria-hidden="true" />
              <span>
                {prayer.prayingCount}{' '}
                {prayer.prayingCount === 1 ? 'person' : 'people'}{' '}
                {isAnswered
                  ? 'prayed with you'
                  : prayer.prayingCount === 1
                    ? 'is praying with you'
                    : 'are praying with you'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-normal text-[#226B6C]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Only visible to you
              </span>
            </p>
          ) : (
            <p className="inline-flex items-center gap-2">
              <HandHeart className="h-4 w-4 shrink-0 text-[#56AAAA]" aria-hidden="true" />
              <span>
                Shared with the community &mdash; others may already be praying
                quietly.
              </span>
            </p>
          )
        ) : (
          <p className="inline-flex items-center gap-2">
            <HandHeart className="h-4 w-4 shrink-0 text-[#56AAAA]" aria-hidden="true" />
            <span>
              {prayer.hasPrayed
                ? 'You are lifting this request up in prayer. Only the person who posted this sees prayer support.'
                : 'Take a quiet moment to lift this request up in your own way.'}
            </span>
          </p>
        )}
        {showDirectLink ? (
          <Link
            to={`/prayer/${prayer.id}`}
            onClick={onNavigateAway}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#378A8B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-sm"
          >
            Open standalone page
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {!isAnswered ? (
        <>
          <Separator />

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant={prayer.hasPrayed ? 'subtle' : 'default'}
              aria-pressed={prayer.hasPrayed}
              onClick={() => onTogglePraying(prayer.id)}
              className="flex-1 rounded-full sm:flex-initial sm:min-w-[190px]"
            >
              {prayer.hasPrayed ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <HandHeart className="h-4 w-4" aria-hidden="true" />
              )}
              {prayer.hasPrayed ? "You're Praying (Undo)" : "I'm Praying"}
            </Button>

            <Button
              variant={prayer.isSaved ? 'secondary' : 'outline'}
              aria-pressed={prayer.isSaved}
              onClick={() => onToggleSave(prayer.id)}
              className={cn(
                'rounded-full',
                prayer.isSaved &&
                  'border-accent/40 bg-accent-soft text-accent-foreground hover:bg-[#FDE6DA]',
              )}
            >
              <Bookmark
                className={cn('h-4 w-4', prayer.isSaved && 'fill-current')}
                aria-hidden="true"
              />
              {prayer.isSaved ? 'Saved to My List' : 'Save Request'}
            </Button>
          </div>
        </>
      ) : null}

      {/* Owner Actions or Moderation Report trigger */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        {prayer.isMine ? (
          <>
            {prayer.status === 'active' ? (
              <button
                type="button"
                onClick={() => setMarkOpen(true)}
                className="inline-flex items-center gap-1.5 rounded text-xs font-medium text-leaf-foreground transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Mark Answered
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded text-xs font-medium text-destructive transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete Permanently
            </button>
          </>
        ) : prayer.hasReported ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Reported for review
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report concern
          </button>
        )}
      </div>

      {reportOpen ? (
        <Suspense fallback={null}>
          <ReportPrayerDialog
            prayerRequestId={prayer.id}
            open={reportOpen}
            onOpenChange={setReportOpen}
          />
        </Suspense>
      ) : null}

      {markOpen ? (
        <Suspense fallback={null}>
          <MarkAnsweredDialog
            prayer={prayer}
            open={markOpen}
            onOpenChange={setMarkOpen}
            onCompleted={onNavigateAway}
          />
        </Suspense>
      ) : null}

      {deleteOpen ? (
        <Suspense fallback={null}>
          <DeletePrayerDialog
            prayer={prayer}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={onNavigateAway}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
