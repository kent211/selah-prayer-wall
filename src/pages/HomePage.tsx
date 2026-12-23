import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  EyeOff,
  HandHeart,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { useHeroStage } from '@/components/shared/heroStageContext';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import { SpotlightCard } from '@/components/shared/SpotlightCard';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PrayerCommandBar } from '@/features/prayer-request/components/PrayerCommandBar';
import { AnsweredPrayerCard } from '@/features/prayer-wall/components/AnsweredPrayerCard';
import { PrayerCard } from '@/features/prayer-wall/components/PrayerCard';
import { PrayerDetailDialog } from '@/features/prayer-wall/components/PrayerDetailDialog';
import { PrayerWallSkeleton } from '@/features/prayer-wall/components/PrayerWallSkeleton';
import { InteractiveVerseCard } from '@/features/reflection/components/InteractiveVerseCard';
import { WebGLErrorBoundary } from '@/features/sanctuary-3d/WebGLErrorBoundary';
import { usePrayers } from '@/hooks/usePrayers';
import { PRAYER_CATEGORIES, SELAH_VERSES } from '@/lib/constants';
import type { PrayerFilterCategory, PrayerRequestView } from '@/types/prayer';

const ScriptureBible3D = lazy(() =>
  import('@/features/sanctuary-3d/ScriptureBible3D').then((module) => ({
    default: module.ScriptureBible3D,
  })),
);

const VERSE_AUTO_ROTATE_MS = 180_000;

function pickInitialVerseIndex(): number {
  if (import.meta.env.MODE === 'test') {
    return 0;
  }
  return Math.floor(Math.random() * SELAH_VERSES.length);
}

export function HomePage() {
  const {
    prayers,
    answeredPrayers,
    savedPrayers,
    maxAnsweredSlots,
    isLoading,
    error,
    refresh,
    openSubmitDialog,
    togglePraying,
    toggleSave,
  } = usePrayers();

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const { setHeroHeight } = useHeroStage();
  const [selectedPrayerId, setSelectedPrayerId] = useState<string | null>(null);
  const [homeCategory, setHomeCategory] = useState<PrayerFilterCategory>('All');
  const [verseIndex, setVerseIndex] = useState<number>(pickInitialVerseIndex);

  const handleTurnBiblePage = useCallback(() => {
    setVerseIndex((prev) => (prev + 1) % SELAH_VERSES.length);
  }, []);

  // Automatically rotate Scripture to a fresh random verse every 3 minutes
  useEffect(() => {
    if (import.meta.env.MODE === 'test' || SELAH_VERSES.length <= 1) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      setVerseIndex((prev) => {
        let next = prev;
        for (let attempt = 0; attempt < 6 && next === prev; attempt += 1) {
          next = Math.floor(Math.random() * SELAH_VERSES.length);
        }
        return next === prev ? (prev + 1) % SELAH_VERSES.length : next;
      });
    }, VERSE_AUTO_ROTATE_MS);

    return () => window.clearInterval(timer);
  }, []);

  // Keep the persistent cinema deck sized to this hero section across responsive breakpoints
  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el) {
      return undefined;
    }
    const updateHeight = () => {
      const next = Math.round(el.getBoundingClientRect().height);
      if (next > 0) {
        setHeroHeight(next);
      }
    };
    updateHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [setHeroHeight]);

  const selectedPrayer = selectedPrayerId
    ? prayers.find((item) => item.id === selectedPrayerId) ?? null
    : null;

  const filteredRecent = useMemo(() => {
    const base =
      homeCategory === 'All'
        ? prayers
        : prayers.filter((item) => item.category === homeCategory);
    return base.slice(0, 6);
  }, [prayers, homeCategory]);

  const handleOpenDetails = useCallback((prayer: PrayerRequestView) => {
    setSelectedPrayerId(prayer.id);
  }, []);

  const handleTogglePraying = useCallback(
    (id: string) => {
      void togglePraying(id);
    },
    [togglePraying],
  );

  const handleToggleSave = useCallback(
    (id: string) => {
      void toggleSave(id);
    },
    [toggleSave],
  );

  const handlePrayWithVerse = useCallback(
    (reference: string) => {
      openSubmitDialog({
        category: 'Spiritual Growth',
        content: `Reflecting on ${reference} — please pray with me for `,
      });
    },
    [openSubmitDialog],
  );

  return (
    <div>
      {/* 1. Full-Bleed Sunlit Morning Cinema Hero (backed by persistent 60fps living sanctuary in AppShell) */}
      <section
        ref={heroSectionRef}
        aria-label="Komunipray community sanctuary"
        className="relative flex min-h-[92svh] w-full flex-col justify-between overflow-hidden bg-transparent pt-20 pb-6 sm:min-h-[100svh] sm:pt-24 sm:pb-10"
      >
        {/* Centered Editorial Hero Copy */}
        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-4 text-center sm:px-6 sm:pt-10 lg:pt-12">
          {/* Minimalist Frosted Daylight Eyebrow Pill */}
          <div className="komuni-pill-glass inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 sm:gap-2.5 sm:px-4">
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[#F5680A] shadow-[0_0_8px_rgba(245,104,10,0.55)]"
              aria-hidden="true"
            />
            <span className="truncate text-[11px] font-medium tracking-[0.01em] text-[#142029] sm:text-xs">
              Open to everyone &middot; Kumunidad + Pray
            </span>
          </div>

          {/* Fluid Editorial Display Headline scaling smoothly from 320px to 2560px */}
          <h1 className="mt-5 font-display text-[clamp(2.05rem,7.2vw,4.55rem)] font-bold leading-[1.06] tracking-[-0.04em] text-[#0F1113] drop-shadow-[0_1px_16px_rgba(255,255,255,0.65)] sm:mt-6">
            Community. Peace. Prayer.
          </h1>

          {/* Clean Single-Line Subtitle */}
          <p className="mt-3.5 max-w-md text-sm font-medium text-[#121D24] drop-shadow-[0_1px_10px_rgba(255,255,255,0.65)] sm:mt-4 sm:max-w-lg sm:text-base">
            An open gathering place where anyone can post a prayer and be held together.
          </p>

          {/* High-Contrast Responsive Pill CTAs (full-width on small mobile, inline on sm+) */}
          <div className="mt-6 flex w-full max-w-xs flex-col items-stretch justify-center gap-2.5 sm:mt-7 sm:max-w-none sm:flex-row sm:items-center sm:gap-3">
            <Button
              size="lg"
              onClick={() => openSubmitDialog()}
              className="btn-tactile-glow h-11 w-full rounded-full bg-[#0F1113] px-7 text-sm font-semibold text-white hover:bg-[#23282E] sm:h-12 sm:w-auto"
            >
              Post a Prayer Request
            </Button>
            <Button
              asChild
              variant="ghost"
              size="lg"
              className="komuni-pill-glass h-11 w-full rounded-full px-6 text-sm font-semibold text-[#0F1113] hover:bg-white/95 sm:h-12 sm:w-auto"
            >
              <Link to="/wall">
                Visit Prayer Wall
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Adaptive breathing room so the sunlit lakeside gathering & dock fit every viewport height */}
        <div className="min-h-[48px] flex-1 sm:min-h-[110px] lg:min-h-[170px]" aria-hidden="true" />

        {/* Bottom Smoked-Glass Community Metrics Dock (non-ranking metrics) */}
        <div className="relative z-10 mx-auto w-full max-w-3xl px-3 sm:px-6">
          <div
            aria-label="Live community prayer summary"
            className="komuni-stats-dock grid grid-cols-2 gap-y-3 rounded-3xl px-4 py-3.5 text-center text-white sm:grid-cols-4 sm:gap-y-0 sm:rounded-full sm:px-8 sm:py-4"
          >
            <div className="px-2">
              <p className="font-display text-xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]">
                {prayers.length}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white/80">
                Active prayers
              </p>
            </div>
            <div className="border-l border-white/15 px-2">
              <p className="font-display text-xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]">
                {answeredPrayers.length}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white/80">
                Answered prayers
              </p>
            </div>
            <div className="border-t border-white/15 px-2 pt-3 sm:border-l sm:border-t-0 sm:pt-0">
              <p className="font-display text-xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]">
                {PRAYER_CATEGORIES.length}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white/80">
                Prayer topics
              </p>
            </div>
            <div className="border-l border-t border-white/15 px-2 pt-3 sm:border-t-0 sm:pt-0">
              <p className="font-display text-xl font-semibold tracking-tight tabular-nums sm:text-[1.7rem]">
                {savedPrayers.length}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white/80">
                Saved by you
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick Command Bar + Live Community Prayer Wall Preview */}
      <section
        aria-labelledby="recent-prayers-heading"
        className="bg-background py-14 sm:py-20"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2E7BC7]">
                Kumunidad + Pray
              </p>
              <h2 className="mt-1.5 text-2xl font-bold text-foreground sm:text-3xl">
                Post a request or search the wall
              </h2>
            </div>
            <PrayerCommandBar />
          </div>

          <div className="mt-14 mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="recent-prayers-heading"
                className="text-2xl font-bold text-foreground sm:text-3xl"
              >
                Recent prayer requests
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pray for anyone in your own time and in your own way.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <label
                  htmlFor="home-category-filter"
                  className="shrink-0 text-xs font-medium text-muted-foreground"
                >
                  Category
                </label>
                <Select
                  value={homeCategory}
                  onValueChange={(value) =>
                    setHomeCategory(value as PrayerFilterCategory)
                  }
                >
                  <SelectTrigger
                    id="home-category-filter"
                    aria-label="Filter recent requests by category"
                    className="h-9 flex-1 rounded-full text-xs sm:w-[190px] sm:flex-initial"
                  >
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Categories</SelectItem>
                    {PRAYER_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Link
                to="/wall"
                className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#0F1113] transition-colors hover:text-[#2E7BC7] sm:self-auto"
              >
                View all requests
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {isLoading ? (
            <PrayerWallSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void refresh()} />
          ) : filteredRecent.length === 0 ? (
            <EmptyState
              icon={HandHeart}
              title={
                homeCategory === 'All'
                  ? 'No prayer requests yet. Be the first to post.'
                  : `No recent requests in ${homeCategory}.`
              }
              description="Post a request openly or anonymously—no account required."
              action={
                <>
                  {homeCategory !== 'All' ? (
                    <Button
                      variant="outline"
                      className="rounded-full"
                      onClick={() => setHomeCategory('All')}
                    >
                      Show all recent
                    </Button>
                  ) : null}
                  <Button
                    onClick={() =>
                      openSubmitDialog(
                        homeCategory === 'All' ? undefined : homeCategory,
                      )
                    }
                    className="btn-tactile-glow rounded-full bg-[#0F1113] text-white hover:bg-[#23282E]"
                  >
                    Post a request
                  </Button>
                </>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredRecent.map((prayer, index) => (
                <ScrollReveal key={prayer.id} delay={Math.min(index * 0.04, 0.16)}>
                  <PrayerCard
                    prayer={prayer}
                    onTogglePraying={handleTogglePraying}
                    onToggleSave={handleToggleSave}
                    onOpenDetails={handleOpenDetails}
                  />
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Interactive 3D Open Scripture Bible & Auto-Randomized Verses */}
      <section
        aria-labelledby="sanctuary-3d-heading"
        className="border-y border-border/80 bg-[linear-gradient(180deg,#F8F6F1_0%,#FAFBFD_100%)] py-16 sm:py-22"
      >
        <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-4 sm:gap-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="min-w-0 space-y-6 lg:col-span-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#E85D2A]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Living Scripture
              </p>
              <h2
                id="sanctuary-3d-heading"
                className="mt-2 text-3xl font-bold text-foreground sm:text-4xl"
              >
                Rooted in Scripture. Held in prayer.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Reflect on a fresh passage as it rotates quietly on its own, or
                turn the pages of the open Bible to explore Scripture and carry
                any verse directly into prayer.
              </p>
            </div>

            {/* Auto-randomized Scripture card synced 1:1 with the 3D Open Bible */}
            <InteractiveVerseCard
              verseIndex={verseIndex}
              onPrayWithVerse={handlePrayWithVerse}
            />
          </div>

          <div className="min-w-0 lg:col-span-7">
            <WebGLErrorBoundary
              fallback={
                <div className="flex h-[320px] items-center justify-center rounded-3xl border border-border bg-surface p-8 text-center sm:h-[430px]">
                  <p className="text-sm text-muted-foreground">
                    Interactive 3D Bible view is unavailable on this device.
                    Reflect on the verse beside it or visit the Prayer Wall.
                  </p>
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="h-[320px] w-full animate-pulse rounded-3xl border border-border bg-surface-subtle min-[420px]:h-[370px] sm:h-[430px] lg:h-[470px]" />
                }
              >
                <ScriptureBible3D
                  verseIndex={verseIndex}
                  onTurnPage={handleTurnBiblePage}
                />
              </Suspense>
            </WebGLErrorBoundary>
          </div>
        </div>
      </section>

      {/* 4. Public Praise Wall (Top 20 Most Recent Answered Prayers Preview) */}
      {answeredPrayers.length > 0 ? (
        <section
          aria-labelledby="recent-answered-heading"
          className="bg-leaf-soft/35 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-leaf-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Praise Wall
                </p>
                <h2
                  id="recent-answered-heading"
                  className="mt-1.5 text-2xl font-bold text-foreground sm:text-3xl"
                >
                  Recent answered prayers
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Celebrating faithfulness together across the Komunipray
                  community.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="rounded-full">
                <Link to="/wall?tab=answered">
                  View all answered ({answeredPrayers.length})
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {answeredPrayers.slice(0, 3).map((prayer, index) => (
                <ScrollReveal key={prayer.id} delay={Math.min(index * 0.05, 0.15)}>
                  <AnsweredPrayerCard prayer={prayer} />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Interactive Minimalist Community Pillars */}
      <section
        aria-labelledby="community-pillars-heading"
        className="bg-background py-14 sm:py-20"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2E7BC7]">
              Open to everyone
            </p>
            <h2
              id="community-pillars-heading"
              className="mt-1.5 text-2xl font-bold text-foreground sm:text-3xl"
            >
              Simple, private, and free of rankings.
            </h2>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <SpotlightCard
              spotlightColor="rgb(46 123 199 / 0.10)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-sky-foreground">
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">
                  Open or completely anonymous
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Post using your name or toggle Anonymous so your identity is
                  never displayed or stored with your request.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSubmitDialog({ isAnonymous: true })}
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#2E7BC7] transition-colors hover:text-[#19548F] cursor-pointer"
              >
                Post anonymously now
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </SpotlightCard>

            <SpotlightCard
              spotlightColor="rgb(79 119 45 / 0.10)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-leaf-soft text-leaf-foreground">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">
                  Remember up to {maxAnsweredSlots} answered prayers
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Mark prayers answered with a gratitude note to share on the
                  Top-20 Praise Wall and keep a personal journal on your device.
                </p>
              </div>
              <Link
                to="/my-prayers"
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-leaf-foreground transition-colors hover:underline"
              >
                Open My Prayers journal
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </SpotlightCard>

            <SpotlightCard
              spotlightColor="rgb(232 93 42 / 0.10)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-foreground">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">
                  Real-time &amp; no popularity scores
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every prayer matters equally—synced live across devices without
                  public counters, rankings, or timers.
                </p>
              </div>
              <Link
                to="/wall"
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#E85D2A] transition-colors hover:text-[#9A3712]"
              >
                Explore the Prayer Wall
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </SpotlightCard>
          </div>
        </div>
      </section>

      <PrayerDetailDialog
        prayer={selectedPrayer}
        open={Boolean(selectedPrayer)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPrayerId(null);
          }
        }}
        onTogglePraying={handleTogglePraying}
        onToggleSave={handleToggleSave}
      />
    </div>
  );
}
