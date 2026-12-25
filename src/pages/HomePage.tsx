import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  EyeOff,
  HandHeart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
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

const PrayerButterflyCanvas3D = lazy(() =>
  import('@/features/sanctuary-3d/PrayerButterflyCanvas3D').then((module) => ({
    default: module.PrayerButterflyCanvas3D,
  })),
);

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

  const [selectedPrayerId, setSelectedPrayerId] = useState<string | null>(null);
  const [homeCategory, setHomeCategory] = useState<PrayerFilterCategory>('All');
  const [verseIndex, setVerseIndex] = useState<number>(pickInitialVerseIndex);
  const [rippleTrigger, setRippleTrigger] = useState(0);
  const [spotlightCursor, setSpotlightCursor] = useState(0);

  const handleTurnBiblePage = useCallback(() => {
    setVerseIndex((prev) => (prev + 1) % SELAH_VERSES.length);
  }, []);

  const handlePrayForSomeone = useCallback(() => {
    if (prayers.length === 0) {
      openSubmitDialog();
      return;
    }
    const target = prayers[spotlightCursor % prayers.length];
    if (target) {
      setSelectedPrayerId(target.id);
      setSpotlightCursor((prev) => prev + 1);
    }
  }, [prayers, spotlightCursor, openSubmitDialog]);

  const handleSendRipple = useCallback(() => {
    setRippleTrigger((prev) => prev + 1);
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
      {/* 1. Pure-White Minimalist Interactive 3D Prayer Butterflies Hero */}
      <section
        aria-label="Komunipray prayer butterflies sanctuary"
        className="relative flex min-h-[92svh] w-full flex-col justify-between overflow-hidden border-b border-border/70 bg-white pt-20 pb-6 sm:min-h-[96svh] sm:pt-24 sm:pb-8"
      >
        <WebGLErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <PrayerButterflyCanvas3D
              prayers={prayers}
              onSelectPrayer={handleOpenDetails}
              rippleTrigger={rippleTrigger}
            />
          </Suspense>
        </WebGLErrorBoundary>

        {/* Centered Editorial Copy (pointer-events-none so the white canvas & 3D butterflies stay directly interactive) */}
        <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-6 text-center sm:px-6 sm:pt-12 lg:pt-14">
          {/* Whisper-White Editorial Eyebrow Pill */}
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#E4EFEF] bg-white/90 px-3.5 py-1.5 shadow-[0_6px_22px_-12px_rgba(29,53,54,0.14)] backdrop-blur-md sm:gap-2.5 sm:px-4">
            <span className="flex items-center -space-x-1" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[#F785CA] ring-1 ring-white" />
              <span className="h-2 w-2 rounded-full bg-[#FBA38B] ring-1 ring-white" />
              <span className="h-2 w-2 rounded-full bg-[#F9C56F] ring-1 ring-white" />
              <span className="h-2 w-2 rounded-full bg-[#A1D8B8] ring-1 ring-white" />
              <span className="h-2 w-2 rounded-full bg-[#56AAAA] ring-1 ring-white" />
            </span>
            <span className="truncate text-[11px] font-semibold tracking-[0.01em] text-[#1D3536] sm:text-xs">
              {prayers.length > 0
                ? `${prayers.length} ${prayers.length === 1 ? 'prayer' : 'prayers'} in flight · Open to everyone`
                : 'Open to everyone · Kumunidad + Pray'}
            </span>
          </div>

          {/* Sculptural Display Headline with Editorial Serif Accent */}
          <h1 className="mt-5 font-display text-[clamp(2.25rem,7vw,4.75rem)] font-bold leading-[1.06] tracking-[-0.032em] text-[#1D3536] sm:mt-6">
            Community. Peace.{' '}
            <span className="relative inline-block font-serif italic font-semibold tracking-[-0.02em] text-[#2D7E80]">
              Prayer.
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-0 -bottom-1 left-0 h-[3px] rounded-full bg-[linear-gradient(90deg,#F785CA_0%,#FBA38B_32%,#F9C56F_58%,#A1D8B8_80%,#56AAAA_100%)] opacity-80 sm:-bottom-1.5 sm:h-[4px]"
              />
            </span>
          </h1>

          {/* Calm Minimalist Subtitle */}
          <p className="mt-4 max-w-md text-sm font-normal leading-relaxed text-[#506C6D] sm:mt-5 sm:max-w-lg sm:text-[1.02rem]">
            Every glowing butterfly carries a live prayer from our community. Hover a wing to read, click to pray, or release your own request.
          </p>

          {/* Refined Dual-Pill CTAs */}
          <div className="pointer-events-auto mt-6 flex w-full max-w-xs flex-col items-stretch justify-center gap-2.5 sm:mt-8 sm:max-w-none sm:flex-row sm:items-center sm:gap-3">
            <Button
              size="lg"
              onClick={() => openSubmitDialog()}
              className="btn-tactile-glow h-11 w-full rounded-full bg-[#378A8B] px-7 text-sm font-semibold text-white hover:bg-[#2C7273] sm:h-12 sm:w-auto"
            >
              Post a Prayer Request
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="group h-11 w-full rounded-full border-[#DCEAE8] bg-white/92 px-6 text-sm font-semibold text-[#1D3536] backdrop-blur-md hover:border-[#56AAAA]/65 hover:bg-white sm:h-12 sm:w-auto"
            >
              <Link to="/wall">
                Visit Prayer Wall
                <ArrowRight
                  className="h-4 w-4 text-[#56AAAA] transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          </div>
        </div>

        {/* Open Gallery Flight Corridor for the 3D Prayer Butterflies */}
        <div
          className="pointer-events-none min-h-[150px] flex-1 sm:min-h-[200px] lg:min-h-[230px]"
          aria-hidden="true"
        />

        {/* Studio Minimalist Sanctuary Dock: Live Pulse + Interactive Butterfly & Ripple Controls */}
        <div className="pointer-events-auto relative z-10 mx-auto w-full max-w-4xl px-3 sm:px-6">
          <div
            aria-label="Live community prayer summary and interactive controls"
            className="komuni-stats-dock flex flex-col items-stretch justify-between gap-3 rounded-3xl px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:rounded-full sm:px-5 sm:py-2.5"
          >
            {/* Interactive Scannable Community Pulse */}
            <div className="grid grid-cols-3 divide-x divide-[#E6EFEF] text-center sm:flex sm:items-center sm:divide-x sm:text-left">
              <Link
                to="/wall"
                className="group px-2 py-0.5 transition-colors sm:px-4"
              >
                <p className="inline-flex items-center justify-center gap-1.5 font-display text-lg font-bold tracking-tight tabular-nums text-[#1D3536] group-hover:text-[#378A8B] sm:text-xl">
                  <span className="h-2 w-2 rounded-full bg-[#F785CA]" aria-hidden="true" />
                  {prayers.length}
                </p>
                <p className="text-[11px] font-medium text-[#506C6D]">Active</p>
              </Link>

              <Link
                to="/wall?tab=answered"
                className="group px-2 py-0.5 transition-colors sm:px-4"
              >
                <p className="inline-flex items-center justify-center gap-1.5 font-display text-lg font-bold tracking-tight tabular-nums text-[#1D3536] group-hover:text-[#1F6B48] sm:text-xl">
                  <span className="h-2 w-2 rounded-full bg-[#A1D8B8]" aria-hidden="true" />
                  {answeredPrayers.length}
                </p>
                <p className="text-[11px] font-medium text-[#506C6D]">Answered</p>
              </Link>

              <Link
                to="/saved"
                className="group px-2 py-0.5 transition-colors sm:px-4"
              >
                <p className="inline-flex items-center justify-center gap-1.5 font-display text-lg font-bold tracking-tight tabular-nums text-[#1D3536] group-hover:text-[#226B6C] sm:text-xl">
                  <span className="h-2 w-2 rounded-full bg-[#56AAAA]" aria-hidden="true" />
                  {savedPrayers.length}
                </p>
                <p className="text-[11px] font-medium text-[#506C6D]">Saved</p>
              </Link>
            </div>

            {/* Direct 1-Tap Sanctuary Actions */}
            <div className="flex items-center justify-center gap-2 border-t border-[#E6EFEF] pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
              <button
                type="button"
                onClick={handleSendRipple}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#E4EFEF] bg-[#FAFDFD] px-3.5 py-1.5 text-xs font-semibold text-[#506C6D] transition-all hover:border-[#56AAAA]/45 hover:bg-white hover:text-[#1D3536] active:scale-[0.98] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F9C56F]" aria-hidden="true" />
                Send ripple
              </button>

              <button
                type="button"
                onClick={handlePrayForSomeone}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#F785CA]/40 bg-[#FFF4FA] px-4 py-1.5 text-xs font-semibold text-[#9A2B6F] transition-all hover:border-[#F785CA] hover:bg-[#FFE8F5] active:scale-[0.98] sm:flex-initial cursor-pointer"
              >
                <HandHeart className="h-3.5 w-3.5 text-[#F785CA]" aria-hidden="true" />
                {prayers.length > 0 ? 'Catch a prayer' : 'Release first prayer'}
              </button>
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
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#378A8B]">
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
                className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#1D3536] transition-colors hover:text-[#378A8B] sm:self-auto"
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
                    className="btn-tactile-glow rounded-full bg-[#378A8B] text-white hover:bg-[#2C7273]"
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
        className="border-y border-border/70 bg-[linear-gradient(180deg,#FAFDFD_0%,#FFFFFF_100%)] py-16 sm:py-22"
      >
        <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-4 sm:gap-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="min-w-0 space-y-6 lg:col-span-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#9A2B6F]">
                <BookOpen className="h-3.5 w-3.5 text-[#F785CA]" aria-hidden="true" />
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

      {/* 5. Interactive Whimsical Community Pillars */}
      <section
        aria-labelledby="community-pillars-heading"
        className="bg-background py-14 sm:py-20"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#378A8B]">
              Open to everyone
            </p>
            <h2
              id="community-pillars-heading"
              className="mt-1.5 text-2xl font-bold text-foreground sm:text-3xl"
            >
              Simple, gentle, and free of rankings.
            </h2>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <SpotlightCard
              spotlightColor="rgb(247 133 202 / 0.14)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blossom-soft text-blossom-foreground">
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
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-blossom-foreground transition-colors hover:underline cursor-pointer"
              >
                Post anonymously now
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </SpotlightCard>

            <SpotlightCard
              spotlightColor="rgb(161 216 184 / 0.18)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-leaf-soft text-leaf-foreground">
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
              spotlightColor="rgb(251 163 139 / 0.16)"
              className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent-foreground">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">
                  Real-time &amp; no popularity scores
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every prayer matters equally—synced live across devices with
                  private author-only support and zero public scoreboards.
                </p>
              </div>
              <Link
                to="/wall"
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-accent-foreground transition-colors hover:underline"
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
