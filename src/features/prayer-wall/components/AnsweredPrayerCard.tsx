import { memo } from 'react';
import { CheckCircle2, EyeOff, HandHeart } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_TONES } from '@/lib/constants';
import { cn, formatFullDate, formatRelativeDate } from '@/lib/utils';
import type { PrayerRequestView } from '@/types/prayer';

interface AnsweredPrayerCardProps {
  prayer: PrayerRequestView;
  density?: 'grid' | 'list';
}

export const AnsweredPrayerCard = memo(function AnsweredPrayerCard({
  prayer,
  density = 'grid',
}: AnsweredPrayerCardProps) {
  const authorLabel = prayer.isAnonymous
    ? 'Anonymous'
    : prayer.displayName ?? 'Anonymous';
  const answeredDateIso = prayer.answeredAt ?? prayer.updatedAt ?? prayer.createdAt;
  const answeredRelative = formatRelativeDate(answeredDateIso);
  const answeredFull = formatFullDate(answeredDateIso);
  const sharedRelative = formatRelativeDate(prayer.createdAt);
  const sharedFull = formatFullDate(prayer.createdAt);
  const isList = density === 'list';

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-xl border border-l-[3px] border-border border-l-[#7BB537] bg-surface shadow-[var(--shadow-subtle)] transition-all duration-200 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]',
        isList ? 'p-4 sm:p-5' : 'p-5',
      )}
    >
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {prayer.isAnonymous ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium italic text-muted-foreground">
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {authorLabel}
              </span>
            ) : (
              <span className="truncate text-sm font-semibold text-foreground">
                {authorLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Answered{' '}
            <time dateTime={answeredDateIso} title={answeredFull}>
              {answeredRelative}
            </time>
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Badge variant={CATEGORY_TONES[prayer.category]}>
            {prayer.category}
          </Badge>
          <Badge variant="leaf">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Answered
          </Badge>
        </div>
      </header>

      {/* Body */}
      <div className="mt-3 flex-1 space-y-3">
        <p className="whitespace-pre-line break-words text-[0.9375rem] leading-[1.66] text-foreground/95">
          {prayer.content}
        </p>

        {prayer.praiseNote ? (
          <div className="rounded-xl border border-leaf/25 bg-leaf-soft/60 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-leaf-foreground">
              Gratitude note
            </p>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-foreground">
              {prayer.praiseNote}
            </p>
          </div>
        ) : null}
      </div>

      {/* Footer */}
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/75 pt-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
          <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
          {prayer.prayingCount}{' '}
          {prayer.prayingCount === 1 ? 'person prayed' : 'people prayed'}
        </span>
        <span>
          Shared{' '}
          <time dateTime={prayer.createdAt} title={sharedFull}>
            {sharedRelative}
          </time>
        </span>
      </footer>
    </article>
  );
});
