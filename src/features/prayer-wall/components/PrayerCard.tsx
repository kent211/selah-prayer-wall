import { memo } from 'react';
import { Bookmark, Clock, EyeOff, HandHeart, MessageCircleHeart } from 'lucide-react';
import { AnimatedCounter } from '@/components/shared/AnimatedCounter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CATEGORY_TONES, type CategoryTone } from '@/lib/constants';
import { cn, formatFullDate, formatRelativeDate } from '@/lib/utils';
import type { PrayerRequestView } from '@/types/prayer';

const TONE_BORDER: Record<CategoryTone, string> = {
  default: 'border-l-[#187570]',
  leaf: 'border-l-[#7BB537]',
  gold: 'border-l-[#EAB738]',
  sky: 'border-l-[#2EAEE6]',
};

interface PrayerCardProps {
  prayer: PrayerRequestView;
  onTogglePraying: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenDetails: (prayer: PrayerRequestView) => void;
  onOpenFocus?: (prayerId: string) => void;
  density?: 'grid' | 'list';
}

export const PrayerCard = memo(function PrayerCard({
  prayer,
  onTogglePraying,
  onToggleSave,
  onOpenDetails,
  onOpenFocus,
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
        'group flex h-full flex-col rounded-xl border border-l-[3px] border-border bg-surface shadow-[var(--shadow-subtle)] transition-all duration-200 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]',
        TONE_BORDER[tone],
        isList ? 'p-4 sm:p-5' : 'p-5',
      )}
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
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
            className="inline-flex items-center text-xs font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-sm cursor-pointer"
          >
            {isLongRequest ? 'Read full request' : 'View details'}
          </button>

          {prayer.totalEncouragements > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-xs text-muted-foreground"
              title={`${prayer.totalEncouragements} quiet ${prayer.totalEncouragements === 1 ? 'encouragement' : 'encouragements'}`}
            >
              <MessageCircleHeart
                className="h-3.5 w-3.5 text-primary-bright"
                aria-hidden="true"
              />
              <span className="tabular-nums">{prayer.totalEncouragements}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Footer Actions */}
      <footer className="mt-4 flex items-center justify-between gap-2 border-t border-border/75 pt-3">
        <Button
          variant={prayer.hasPrayed ? 'subtle' : 'outline'}
          size="sm"
          aria-pressed={prayer.hasPrayed}
          aria-label={
            prayer.hasPrayed
              ? `Remove your prayer acknowledgment for ${authorLabel}. Currently ${prayer.prayingCount} praying.`
              : `I'm praying for ${authorLabel}. Currently ${prayer.prayingCount} praying.`
          }
          onClick={() => onTogglePraying(prayer.id)}
          className={cn(
            'h-8 gap-2 px-3 text-xs font-medium transition-colors',
            prayer.hasPrayed
              ? 'border-primary/30 bg-primary-soft text-primary hover:bg-[#D8ECEA]'
              : 'border-border-strong bg-surface text-foreground hover:border-primary/40 hover:bg-primary-soft/50 hover:text-primary',
          )}
        >
          <HandHeart
            className={cn('h-3.5 w-3.5', prayer.hasPrayed && 'text-primary')}
            aria-hidden="true"
          />
          <span>{prayer.hasPrayed ? 'Praying' : "I'm Praying"}</span>
          <span
            aria-hidden="true"
            className={cn(
              'h-3 w-px',
              prayer.hasPrayed ? 'bg-primary/25' : 'bg-border-strong',
            )}
          />
          <AnimatedCounter
            value={prayer.prayingCount}
            className="text-xs font-semibold"
          />
        </Button>

        <div className="flex items-center gap-1">
          {onOpenFocus ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Pray in focus mode for ${authorLabel}`}
              title="Pray in focus mode"
              onClick={() => onOpenFocus(prayer.id)}
              className="h-8 w-8 text-muted-foreground hover:bg-primary-soft/60 hover:text-primary"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : null}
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
              'h-8 gap-1.5 px-2.5 text-xs font-medium',
              prayer.isSaved
                ? 'bg-accent-soft text-accent-foreground hover:bg-[#F7EBCB]'
                : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
            )}
          >
            <Bookmark
              className={cn('h-3.5 w-3.5', prayer.isSaved && 'fill-current')}
              aria-hidden="true"
            />
            <span>{prayer.isSaved ? 'Saved' : 'Save'}</span>
          </Button>
        </div>
      </footer>
    </article>
  );
});
