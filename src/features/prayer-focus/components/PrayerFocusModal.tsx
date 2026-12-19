import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  HandHeart,
} from 'lucide-react';
import { ChurchLogo } from '@/components/shared/ChurchLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePrayers } from '@/hooks/usePrayers';
import {
  CATEGORY_TONES,
  ENCOURAGEMENT_OPTIONS,
  SELAH_VERSES,
} from '@/lib/constants';
import { cn, formatRelativeDate } from '@/lib/utils';

type TimerOption = 0 | 30 | 60;

const TIMER_OPTIONS: { value: TimerOption; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
];

const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function PrayerFocusModal() {
  const {
    prayers,
    savedPrayers,
    prayerFocus,
    closePrayerFocus,
    togglePraying,
    toggleSave,
    selectEncouragement,
  } = usePrayers();

  const list = useMemo(
    () => (prayerFocus.source === 'saved' ? savedPrayers : prayers),
    [prayerFocus.source, savedPrayers, prayers],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [sessionPrayedIds, setSessionPrayedIds] = useState<string[]>([]);
  const [timerSeconds, setTimerSeconds] = useState<TimerOption>(0);
  const [remaining, setRemaining] = useState(0);
  const [reflectionIndex, setReflectionIndex] = useState(0);

  // Align initial card whenever the focus session opens.
  useEffect(() => {
    if (!prayerFocus.open) {
      return;
    }
    setCompleted(false);
    setSessionPrayedIds([]);
    setRemaining(timerSeconds);
    if (prayerFocus.initialPrayerId) {
      const idx = list.findIndex((item) => item.id === prayerFocus.initialPrayerId);
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else {
      setCurrentIndex(0);
    }
    setReflectionIndex(Math.floor(Math.random() * SELAH_VERSES.length));
    // Intentionally reset only on open / source / initial target changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayerFocus.open, prayerFocus.source, prayerFocus.initialPrayerId]);

  // Keep index valid if items are unsaved while praying through Saved Prayers.
  useEffect(() => {
    if (list.length > 0 && currentIndex >= list.length) {
      setCurrentIndex(list.length - 1);
    }
  }, [list.length, currentIndex]);

  // Single lightweight 1s interval when a quiet prayer timer is enabled.
  useEffect(() => {
    if (!prayerFocus.open || completed || timerSeconds === 0 || list.length === 0) {
      return;
    }
    setRemaining(timerSeconds);
    const interval = window.setInterval(() => {
      setRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [prayerFocus.open, completed, timerSeconds, currentIndex, list.length]);

  const currentPrayer = list[currentIndex] ?? null;

  const goPrevious = useCallback(() => {
    if (completed) {
      setCompleted(false);
      return;
    }
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, [completed]);

  const goNext = useCallback(() => {
    if (list.length === 0) {
      return;
    }
    if (currentIndex >= list.length - 1) {
      setCompleted(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, list.length]);

  // Gentle keyboard shortcuts (← / →) inside Focus Mode.
  useEffect(() => {
    if (!prayerFocus.open) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowRight' && !completed) {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrevious();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [prayerFocus.open, completed, goNext, goPrevious]);

  const handlePrayAmen = async () => {
    if (!currentPrayer) {
      return;
    }
    const wasPrayed = currentPrayer.hasPrayed;
    await togglePraying(currentPrayer.id);
    if (!wasPrayed) {
      setSessionPrayedIds((prev) =>
        prev.includes(currentPrayer.id) ? prev : [...prev, currentPrayer.id],
      );
    }
  };

  const progressRatio =
    timerSeconds > 0 ? Math.max(0, Math.min(1, remaining / timerSeconds)) : 0;
  const ringDashOffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const reflectionVerse = SELAH_VERSES[reflectionIndex] ?? SELAH_VERSES[0];

  const sourceLabel =
    prayerFocus.source === 'saved'
      ? 'Saved Prayers'
      : 'ICOC East Pasig Prayer Wall';

  return (
    <Dialog
      open={prayerFocus.open}
      onOpenChange={(open) => {
        if (!open) {
          closePrayerFocus();
        }
      }}
    >
      <DialogContent className="flex max-h-[90dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="church-spectrum-bar h-[2px] w-full shrink-0" aria-hidden="true" />

        {/* Section 1: Pinned Header */}
        <div className="shrink-0 border-b border-border/70 px-5 py-4 sm:px-7 sm:py-5">
          <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0 pr-9">
            <div className="flex min-w-0 items-center gap-2.5">
              <ChurchLogo size={28} alt="ICOC East Pasig emblem" />
              <div className="min-w-0">
                <DialogTitle className="text-lg sm:text-xl">
                  Pause &amp; Pray
                </DialogTitle>
                <DialogDescription className="truncate text-xs">
                  {sourceLabel}
                  {list.length > 0 && !completed
                    ? ` · ${currentIndex + 1} of ${list.length}`
                    : ''}
                </DialogDescription>
              </div>
            </div>

            {!completed && list.length > 0 ? (
              <div
                role="group"
                aria-label="Quiet prayer timer"
                className="hidden shrink-0 items-center gap-1 rounded-full border border-border bg-surface-subtle/70 p-0.5 sm:inline-flex"
              >
                {TIMER_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={timerSeconds === option.value}
                    onClick={() => {
                      setTimerSeconds(option.value);
                      setRemaining(option.value);
                    }}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      timerSeconds === option.value
                        ? 'bg-surface text-primary shadow-[var(--shadow-subtle)]'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}
          </DialogHeader>

          {/* Timer readout when active */}
          {!completed && list.length > 0 && timerSeconds > 0 ? (
            <div className="mt-3 flex items-center gap-2.5 text-xs text-muted-foreground">
              <svg
                width="26"
                height="26"
                viewBox="0 0 26 26"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="13"
                  cy="13"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  className="text-border"
                />
                <circle
                  cx="13"
                  cy="13"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringDashOffset}
                  className="text-primary transition-[stroke-dashoffset] duration-700 ease-linear"
                />
              </svg>
              <span className="tabular-nums" aria-live="off">
                {remaining > 0
                  ? `${remaining}s of quiet prayer remaining`
                  : 'Amen — move to the next request whenever you are ready.'}
              </span>
            </div>
          ) : null}
        </div>

        {/* Section 2: Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto subtle-scrollbar px-5 py-5 sm:px-7 sm:py-6">
          {list.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-serif text-lg text-foreground">
                No prayer requests to pray through right now.
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Save requests from the wall or share one to begin.
              </p>
              <Button className="mt-6" onClick={closePrayerFocus}>
                Close
              </Button>
            </div>
          ) : completed ? (
            <div className="py-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-leaf-soft text-leaf-foreground">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-foreground">
                Amen. Thank you for praying.
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {sessionPrayedIds.length > 0
                  ? `You lifted up ${sessionPrayedIds.length} ${sessionPrayedIds.length === 1 ? 'request' : 'requests'} during this quiet moment with our church family.`
                  : 'Every quiet moment spent remembering our church family matters.'}
              </p>

              <blockquote className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-subtle/60 px-5 py-4">
                <p className="font-serif text-base italic leading-relaxed text-foreground">
                  &ldquo;{reflectionVerse.text}&rdquo;
                </p>
                <footer className="mt-2 text-xs font-medium text-primary">
                  {reflectionVerse.reference}
                </footer>
              </blockquote>

              <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
                <Button
                  variant="outline"
                  onClick={() => {
                    setCompleted(false);
                    setCurrentIndex(0);
                  }}
                >
                  Pray Again
                </Button>
                <Button onClick={closePrayerFocus}>Return to Selah</Button>
              </div>
            </div>
          ) : currentPrayer ? (
            <div className="space-y-5">
              {/* Calm prayer card */}
              <div className="rounded-2xl border border-border bg-surface-subtle/45 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {currentPrayer.isAnonymous ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium italic text-muted-foreground">
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Anonymous
                      </span>
                    ) : (
                      <span className="text-sm font-semibold text-foreground">
                        {currentPrayer.displayName ?? 'Anonymous'}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      &middot; {formatRelativeDate(currentPrayer.createdAt)}
                    </span>
                  </div>
                  <Badge variant={CATEGORY_TONES[currentPrayer.category]}>
                    {currentPrayer.category}
                  </Badge>
                </div>

                <p className="mt-4 whitespace-pre-line break-words font-serif text-lg leading-[1.74] text-foreground sm:text-[1.15rem]">
                  {currentPrayer.content}
                </p>
              </div>

              {/* Quiet Encouragement Chips */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Leave a quiet encouragement
                </p>
                <div className="flex flex-wrap gap-2">
                  {ENCOURAGEMENT_OPTIONS.map((option) => {
                    const active = currentPrayer.myEncouragement === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          void selectEncouragement(currentPrayer.id, option)
                        }
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          active
                            ? 'border-primary/40 bg-primary-soft text-primary'
                            : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground',
                        )}
                      >
                        {active ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : null}
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Section 3: Pinned Footer (Actions + Navigation) */}
        {!completed && currentPrayer ? (
          <div className="shrink-0 space-y-3 border-t border-border/80 bg-surface px-5 py-4 sm:px-7">
            {/* Primary sanctuary actions */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Button
                size="lg"
                variant={currentPrayer.hasPrayed ? 'subtle' : 'default'}
                aria-pressed={currentPrayer.hasPrayed}
                onClick={() => void handlePrayAmen()}
                className="flex-1"
              >
                <HandHeart className="h-4 w-4" aria-hidden="true" />
                {currentPrayer.hasPrayed
                  ? 'Praying ✓ (Undo)'
                  : "I'm Praying — Amen"}
              </Button>
              <Button
                size="lg"
                variant="outline"
                aria-pressed={currentPrayer.isSaved}
                onClick={() => void toggleSave(currentPrayer.id)}
                className={cn(
                  currentPrayer.isSaved &&
                    'border-accent/40 bg-accent-soft text-accent-foreground hover:bg-[#F7EBCB]',
                )}
              >
                <Bookmark
                  className={cn(
                    'h-4 w-4',
                    currentPrayer.isSaved && 'fill-current',
                  )}
                  aria-hidden="true"
                />
                {currentPrayer.isSaved ? 'Saved' : 'Save'}
              </Button>
            </div>

            {/* Progress navigation */}
            <div className="flex items-center justify-between pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={goPrevious}
                disabled={currentIndex === 0}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>

              <span className="text-xs text-muted-foreground tabular-nums">
                {currentPrayer.prayingCount}{' '}
                {currentPrayer.prayingCount === 1 ? 'person' : 'people'} praying
              </span>

              <Button variant="secondary" size="sm" onClick={goNext}>
                {currentIndex >= list.length - 1
                  ? 'Finish & Reflect'
                  : 'Next Request'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
