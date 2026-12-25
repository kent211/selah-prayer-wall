import { memo } from 'react';
import { Bookmark, Check, EyeOff, HandHeart } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CATEGORY_TONES, type CategoryTone } from '@/lib/constants';
import { cn, formatFullDate, formatRelativeDate } from '@/lib/utils';
import type { PrayerRequestView } from '@/types/prayer';

const TONE_BORDER: Record<CategoryTone, string> = {
  default: 'border-l-[#F785CA]',
  leaf: 'border-l-[#A1D8B8]',
  gold: 'border-l-[#F9C56F]',
  sky: 'border-l-[#56AAAA]',
};

interface PrayerCardProps {
  prayer: PrayerRequestView;
  onTogglePraying: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenDetails: (prayer: PrayerRequestView) => void;
  density?: 'grid' | 'list';
}

export const PrayerCard = memo(function PrayerCard({
  prayer,
  onTogglePraying,
  onToggleSave,
  onOpenDetails,
  density = 'grid',
}: PrayerCardProps) {
  const authorLabel = prayer.isAnonymous
    ? 'Anonymous'
    : prayer.displayName ?? 'Anonymous';
  const relativeDate = formatRelativeDate(prayer.createdAt);
  const fullDate = formatFullDate(prayer.createdAt);
  const tone = CATEGORY_TONES[prayer.category];
  const isLongRequest = prayer.content.length > 210;
  const isList = density === 'list';

  return (
    <article
      className={cn(
        'group flex h-full flex-col rounded-2xl border border-l-[3px] border-border bg-surface shadow-[var(--shadow-subtle)] transition-all duration-200 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]',
        TONE_BORDER[tone],
        isList ? 'p-4 sm:p-5' : 'p-5',
      )}
    >
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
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
          <span className="text-border-strong" aria-hidden="true">
            &middot;
          </span>
          <time
            dateTime={prayer.createdAt}
            title={fullDate}
            className="text-xs text-muted-foreground"
          >
            {relativeDate}
          </time>
        </div>

        <Badge variant={tone} className="shrink-0">
          {prayer.category}
        </Badge>
      </header>

      {/* Body */}
      <div className="mt-3 flex-1">
        <p
          className={cn(
            'whitespace-pre-line break-words text-[0.9375rem] leading-[1.66] text-foreground/95',
            isList ? 'line-clamp-3' : 'line-clamp-4',
          )}
        >
          {prayer.content}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetails(prayer)}
            className="inline-flex items-center text-xs font-medium text-[#378A8B] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-sm cursor-pointer"
          >
            {isLongRequest ? 'Read full request' : 'View details'}
          </button>
        </div>
      </div>

      {/* Footer Actions (Personal commitment without public ranking counts) */}
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/75 pt-3">
        <Button
          variant={prayer.hasPrayed ? 'subtle' : 'outline'}
          size="sm"
          aria-pressed={prayer.hasPrayed}
          aria-label={
            prayer.hasPrayed
              ? `Remove your prayer commitment for ${authorLabel}`
              : `I'm praying for ${authorLabel}`
          }
          onClick={() => onTogglePraying(prayer.id)}
          className={cn(
            'min-h-[36px] gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors sm:h-8 sm:min-h-0',
            prayer.hasPrayed
              ? 'border-[#56AAAA]/40 bg-primary-soft text-[#226B6C] hover:bg-[#DAF0F0]'
              : 'border-border-strong bg-surface text-foreground hover:border-[#56AAAA]/55 hover:bg-primary-soft/70 hover:text-[#226B6C]',
          )}
        >
          {prayer.hasPrayed ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{prayer.hasPrayed ? 'Praying' : "I'm Praying"}</span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          aria-pressed={prayer.isSaved}
          aria-label={
            prayer.isSaved
              ? 'Remove from saved prayers'
              : 'Save prayer request'
          }
          onClick={() => onToggleSave(prayer.id)}
          className={cn(
            'min-h-[36px] gap-1.5 rounded-full px-3 text-xs font-medium sm:h-8 sm:min-h-0',
            prayer.isSaved
              ? 'bg-accent-soft text-accent-foreground hover:bg-[#FDE6DA]'
              : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
          )}
        >
          <Bookmark
            className={cn('h-3.5 w-3.5', prayer.isSaved && 'fill-current')}
            aria-hidden="true"
          />
          <span>{prayer.isSaved ? 'Saved' : 'Save'}</span>
        </Button>
      </footer>
    </article>
  );
});
