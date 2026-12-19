import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  HandHeart,
  Lock,
  MessageCircleHeart,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { BlurText } from '@/components/shared/BlurText';
import { ChurchLogo } from '@/components/shared/ChurchLogo';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { ScrollReveal } from '@/components/shared/ScrollReveal';
import { SpotlightCard } from '@/components/shared/SpotlightCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PrayerCommandBar } from '@/features/prayer-request/components/PrayerCommandBar';
import { AnsweredPrayerCard } from '@/features/prayer-wall/components/AnsweredPrayerCard';
import { PrayerCard } from '@/features/prayer-wall/components/PrayerCard';
import { PrayerDetailDialog } from '@/features/prayer-wall/components/PrayerDetailDialog';
import { PrayerWallSkeleton } from '@/features/prayer-wall/components/PrayerWallSkeleton';
import { usePrayers } from '@/hooks/usePrayers';
import {
  CATEGORY_TONES,
  ENCOURAGEMENT_OPTIONS,
  SELAH_VERSES,
} from '@/lib/constants';
import { cn, formatRelativeDate } from '@/lib/utils';
import type { PrayerCategory, PrayerRequestView } from '@/types/prayer';

const HOME_FILTER_CATEGORIES: readonly ('All' | PrayerCategory)[] = [
  'All',
  'Health',
  'Family',
  'Studies',
  'Work and Career',
  'Personal Struggles',
];

type BentoExperienceTab = 'pray' | 'manage' | 'privacy';

const BENTO_TABS: ReadonlyArray<{
  id: BentoExperienceTab;
  label: string;
  heading: string;
  description: string;
}> = [
  {
    id: 'pray',
    label: 'Stand in Prayer',
    heading: 'Designed for quiet care, never noisy feeds.',
    description:
      'Acknowledge requests with a single tap, send preset quiet encouragements, or step into guided Focus Mode with an optional stillness timer.',
  },
  {
    id: 'manage',
    label: 'Answered & Delete',
    heading: 'Celebrate answered prayers and stay in control.',
    description:
      'Move your own requests off the public wall with an optional gratitude note, or permanently delete them—cascading cleanly across the database.',
  },
  {
    id: 'privacy',
    label: 'Privacy & Anti-Spam',
    heading: 'Built safe and sustainable on our church free tier.',
    description:
      'Anonymous submissions omit your name from storage and public responses, while per-device limits and server-side guards stop spam and flooding.',
  },
];

export function HomePage() {
  const {
    prayers,
    answeredPrayers,
    savedPrayers,
    activeSlotCount,
    maxActiveSlots,
    isLoading,
    error,
    refresh,
    openSubmitDialog,
    openPrayerFocus,
    togglePraying,
    toggleSave,
  } = usePrayers();

  const prefersReducedMotion = useReducedMotion();
  const [selectedPrayerId, setSelectedPrayerId] = useState<string | null>(null);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [verseIndex, setVerseIndex] = useState(0);
  const [homeCategory, setHomeCategory] = useState<'All' | PrayerCategory>('All');
  const [bentoTab, setBentoTab] = useState<BentoExperienceTab>('pray');
  const [previewBlessing, setPreviewBlessing] = useState<string>('Praying for peace');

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

  const totalPrayersLifted = useMemo(
    () => prayers.reduce((sum, item) => sum + item.prayingCount, 0),
    [prayers],
  );

  const safeSpotlightIndex =
    prayers.length > 0 ? spotlightIndex % prayers.length : 0;
  const spotlightPrayer = prayers[safeSpotlightIndex] ?? null;
  const currentVerse = SELAH_VERSES[verseIndex] ?? SELAH_VERSES[0];
  const activeTabMeta =
    BENTO_TABS.find((item) => item.id === bentoTab) ?? BENTO_TABS[0];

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

  const handleOpenFocus = useCallback(
    (prayerId: string) => {
      openPrayerFocus({ source: 'wall', initialPrayerId: prayerId });
    },
    [openPrayerFocus],
  );

  return (
    <div>
      {/* Ambient Radial Mesh + Dot-Grid 12-Column Hero */}
      <section className="selah-ambient-hero overflow-hidden border-b border-border/80">
        <div
          aria-hidden="true"
          className="selah-dot-grid pointer-events-none absolute inset-0"
        />

        <div className="relative z-10 mx-auto grid max-w-[1440px] items-start gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          {/* Left 7 cols: Brand, Editorial Headline, Glowing Command Bar, CTAs */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-3 rounded-full border border-border bg-surface/85 py-1.5 pl-1.5 pr-4 shadow-[var(--shadow-subtle)] backdrop-blur-md">
              <ChurchLogo size={32} alt="ICOC East Pasig globe and cross emblem" />
              <div className="leading-tight">
                <p className="text-xs font-semibold tracking-wide text-primary">
                  ICOC East Pasig Prayer Wall
                </p>
                <p className="text-[11px] text-muted-foreground">
                  A place to share. A community that cares.
                </p>
              </div>
            </div>

            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
              <BlurText text="Pause. Share. Pray together." />
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              A calm, modern sanctuary where our church family brings requests
              openly or anonymously, lifts one another up, and celebrates
              answered prayers.
            </p>

            {/* Glowing Interactive Prayer Prompt / Command Bar */}
            <div className="mt-8">
              <PrayerCommandBar />
            </div>

            {/* Tactile CTAs (full-width on mobile) */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                size="lg"
                onClick={() => openSubmitDialog()}
                className="btn-tactile-glow w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Share a Prayer Request
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full bg-surface/85 backdrop-blur-sm sm:w-auto"
              >
                <Link to="/wall">
                  Visit Prayer Wall
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {prayers.length > 0 ? (
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => openPrayerFocus({ source: 'wall' })}
                  className="w-full text-primary hover:bg-primary-soft/65 hover:text-primary sm:w-auto"
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Pause &amp; Pray
                </Button>
              ) : null}
            </div>

            {/* Live understated typographic pulse */}
            <p className="mt-6 text-xs text-muted-foreground tabular-nums sm:text-sm">
              <span className="font-semibold text-foreground">{prayers.length}</span>{' '}
              active requests
              <span className="mx-2 text-border-strong">&middot;</span>
              <span className="font-semibold text-primary">{totalPrayersLifted}</span>{' '}
              prayers lifted up
              <span className="mx-2 text-border-strong">&middot;</span>
              <span className="font-semibold text-foreground">{savedPrayers.length}</span>{' '}
              saved by you
            </p>
          </div>

          {/* Right 5 cols: Glassmorphic Spotlight Card + Scripture Switcher */}
          <div className="space-y-4 lg:col-span-5">
            <SpotlightCard
              spotlightColor="rgb(43 158 151 / 0.16)"
              className="overflow-hidden"
            >
              <div className="church-spectrum-bar h-[2px] w-full" aria-hidden="true" />
              <div className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-leaf"
                    />
                    Selah Moment
                  </span>
                  {prayers.length > 1 ? (
                    <div className="flex items-center gap-1">
                      <span className="mr-1 text-[11px] tabular-nums text-muted-foreground">
                        {safeSpotlightIndex + 1} / {prayers.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Previous spotlight prayer"
                        onClick={() =>
                          setSpotlightIndex(
                            (prev) => (prev - 1 + prayers.length) % prayers.length,
                          )
                        }
                        className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next spotlight prayer"
                        onClick={() =>
                          setSpotlightIndex((prev) => (prev + 1) % prayers.length)
                        }
                        className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>

                {spotlightPrayer ? (
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs">
                        {spotlightPrayer.isAnonymous ? (
                          <span className="inline-flex items-center gap-1 font-medium italic text-muted-foreground">
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Anonymous
                          </span>
                        ) : (
                          <span className="font-semibold text-foreground">
                            {spotlightPrayer.displayName ?? 'Anonymous'}
                          </span>
                        )}
                        <span className="text-muted-foreground">
                          &middot; {formatRelativeDate(spotlightPrayer.createdAt)}
                        </span>
                      </div>
                      <Badge variant={CATEGORY_TONES[spotlightPrayer.category]}>
                        {spotlightPrayer.category}
                      </Badge>
                    </div>

                    <p className="mt-4 line-clamp-4 whitespace-pre-line font-serif text-[1.06rem] leading-[1.7] text-foreground">
                      {spotlightPrayer.content}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border/75 pt-4">
                      <Button
                        size="sm"
                        variant={spotlightPrayer.hasPrayed ? 'subtle' : 'default'}
                        aria-pressed={spotlightPrayer.hasPrayed}
                        onClick={() => void togglePraying(spotlightPrayer.id)}
                        className="btn-tactile-glow h-9 gap-2 px-3.5 text-xs"
                      >
                        <HandHeart className="h-4 w-4" aria-hidden="true" />
                        {spotlightPrayer.hasPrayed ? 'Praying' : "I'm Praying"}
                        <span className="tabular-nums opacity-85">
                          {spotlightPrayer.prayingCount}
                        </span>
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenDetails(spotlightPrayer)}
                          className="h-9 px-3 text-xs text-primary hover:bg-primary-soft/65"
                        >
                          Read full
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-pressed={spotlightPrayer.isSaved}
                          aria-label={
                            spotlightPrayer.isSaved
                              ? 'Remove from saved prayers'
                              : 'Save prayer request'
                          }
                          onClick={() => void toggleSave(spotlightPrayer.id)}
                          className={cn(
                            'h-9 w-9',
                            spotlightPrayer.isSaved
                              ? 'bg-accent-soft text-accent-foreground'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          <Bookmark
                            className={cn(
                              'h-4 w-4',
                              spotlightPrayer.isSaved && 'fill-current',
                            )}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="font-serif text-lg text-foreground">
                      Our prayer wall is ready for the first request.
                    </p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Share openly or anonymously—others will pray with you here.
                    </p>
                    <Button
                      size="sm"
                      className="btn-tactile-glow mt-4"
                      onClick={() => openSubmitDialog()}
                    >
                      Share First Request
                    </Button>
                  </div>
                )}
              </div>
            </SpotlightCard>

            {/* Glassmorphic Scripture Switcher */}
            <SpotlightCard
              spotlightColor="rgb(234 183 56 / 0.14)"
              className="p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <blockquote className="min-w-0">
                  <p className="font-serif text-sm italic leading-relaxed text-foreground sm:text-[0.95rem]">
                    &ldquo;{currentVerse.text}&rdquo;
                  </p>
                  <footer className="mt-1.5 text-xs font-medium text-primary">
                    {currentVerse.reference}
                  </footer>
                </blockquote>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setVerseIndex((prev) => (prev + 1) % SELAH_VERSES.length)
                  }
                  className="h-8 shrink-0 px-2.5 text-xs text-muted-foreground hover:text-primary"
                >
                  Next verse
                </Button>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* Recent Prayer Requests (12-column max-w-[1440px]) */}
      <section
        aria-labelledby="recent-prayers-heading"
        className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      >
        <ScrollReveal>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="recent-prayers-heading"
                className="text-2xl font-semibold text-foreground sm:text-3xl"
              >
                Recent prayer requests
              </h2>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                Stand with someone in ICOC East Pasig today.
              </p>
            </div>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="w-fit text-primary hover:bg-primary-soft/65 hover:text-primary"
            >
              <Link to="/wall">
                View all requests
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {prayers.length > 0 ? (
            <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
              {HOME_FILTER_CATEGORIES.map((cat) => {
                const active = homeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setHomeCategory(cat)}
                    className={cn(
                      'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-[var(--shadow-subtle)]'
                        : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground',
                    )}
                  >
                    {cat === 'All' ? 'All' : cat}
                  </button>
                );
              })}
            </div>
          ) : null}
        </ScrollReveal>

        <div className="mt-6">
          {isLoading ? (
            <PrayerWallSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void refresh()} />
          ) : prayers.length === 0 ? (
            <EmptyState
              icon={HandHeart}
              title="No prayer requests yet. Be the first to share."
              description="Whether you are carrying something heavy or celebrating a quiet answer to prayer, this space is here for you."
              action={
                <Button onClick={() => openSubmitDialog()} className="btn-tactile-glow">
                  Share a Prayer Request
                </Button>
              }
            />
          ) : filteredRecent.length === 0 ? (
            <EmptyState
              icon={HandHeart}
              title={`No ${homeCategory} requests yet.`}
              description="Show all recent requests or share one in this category."
              action={
                <>
                  <Button
                    variant="outline"
                    onClick={() => setHomeCategory('All')}
                  >
                    Show all
                  </Button>
                  <Button
                    onClick={() =>
                      openSubmitDialog(
                        homeCategory === 'All' ? undefined : homeCategory,
                      )
                    }
                    className="btn-tactile-glow"
                  >
                    Share a request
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
                    onOpenFocus={handleOpenFocus}
                  />
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Public Answered Prayers Highlight (Top 3 of the latest 20) */}
      {answeredPrayers.length > 0 ? (
        <section
          aria-labelledby="recent-answered-heading"
          className="border-t border-border/80 bg-leaf-soft/30"
        >
          <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
            <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-leaf-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Praise Wall
                </p>
                <h2
                  id="recent-answered-heading"
                  className="mt-1 font-serif text-2xl font-semibold text-foreground sm:text-3xl"
                >
                  Recent answered prayers
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Celebrating how God has answered prayers across ICOC East Pasig.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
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

      {/* Interactive Asymmetric Bento Grid with Tab Switcher & Mouse Spotlights */}
      <section
        aria-labelledby="bento-features-heading"
        className="border-t border-border/80 bg-surface-subtle/40"
      >
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Designed for our church
                </p>
                <h2
                  id="bento-features-heading"
                  className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl"
                >
                  A calmer, more intentional way to pray together
                </h2>
              </div>

              {/* Interactive Experience Tab Switcher */}
              <div
                role="tablist"
                aria-label="Explore Selah experiences"
                className="no-scrollbar inline-flex w-full gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1 shadow-[var(--shadow-subtle)] sm:w-auto"
              >
                {BENTO_TABS.map((tab) => {
                  const active = bentoTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setBentoTab(tab.id)}
                      className={cn(
                        'shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm cursor-pointer',
                        active
                          ? 'bg-primary text-primary-foreground shadow-[var(--shadow-subtle)]'
                          : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>

          <div className="mt-8 grid gap-4 lg:grid-cols-12">
            {/* Wide Featured Interactive Bento Card (7 cols) */}
            <ScrollReveal className="lg:col-span-7">
              <SpotlightCard
                spotlightColor="rgb(24 117 112 / 0.14)"
                className="h-full p-6 sm:p-8"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={bentoTab}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="flex h-full flex-col justify-between gap-6"
                  >
                    <div>
                      <Badge variant="default">{activeTabMeta.label}</Badge>
                      <h3 className="mt-4 text-2xl font-semibold text-foreground sm:text-[1.75rem]">
                        {activeTabMeta.heading}
                      </h3>
                      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                        {activeTabMeta.description}
                      </p>
                    </div>

                    {bentoTab === 'pray' ? (
                      <div className="rounded-xl border border-border bg-background/80 p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Try an encouragement chip preview
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {ENCOURAGEMENT_OPTIONS.map((option) => {
                            const selected = previewBlessing === option;
                            return (
                              <button
                                key={option}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setPreviewBlessing(option)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                                  selected
                                    ? 'border-primary/40 bg-primary-soft text-primary'
                                    : 'border-border bg-surface text-muted-foreground hover:text-foreground',
                                )}
                              >
                                {selected ? (
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                ) : null}
                                {option}
                              </button>
                            );
                          })}
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/75 pt-3">
                          <span className="text-xs text-muted-foreground">
                            Selected: <strong className="text-foreground">{previewBlessing}</strong>
                          </span>
                          <Button
                            size="sm"
                            variant="subtle"
                            disabled={prayers.length === 0}
                            onClick={() => openPrayerFocus({ source: 'wall' })}
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Launch Focus Mode
                          </Button>
                        </div>
                      </div>
                    ) : bentoTab === 'manage' ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-leaf/30 bg-leaf-soft/65 p-4">
                          <div className="flex items-center gap-2 text-sm font-semibold text-leaf-foreground">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Answered Prayers
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
                            Add a brief gratitude note and free up one of your
                            active prayer slots immediately.
                          </p>
                        </div>
                        <div className="rounded-xl border border-destructive/20 bg-destructive-soft/65 p-4">
                          <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Permanent Delete
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
                            Remove your request completely along with its
                            acknowledgments and saved copies.
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <Button asChild size="sm" variant="outline">
                            <Link to="/my-prayers">
                              Open My Prayers
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border bg-background/80 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                            Active device quota
                          </span>
                          <span className="font-semibold tabular-nums text-primary">
                            {activeSlotCount} / {maxActiveSlots} used
                          </span>
                        </div>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((activeSlotCount / maxActiveSlots) * 100))}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                          Protected by Row Level Security, anonymous name
                          omission, URL-spam filtering, duplicate cooldowns, and
                          free-tier row ceilings.
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </SpotlightCard>
            </ScrollReveal>

            {/* Right 5 cols: Pause & Pray Card */}
            <ScrollReveal delay={0.05} className="lg:col-span-5">
              <SpotlightCard
                spotlightColor="rgb(46 174 230 / 0.16)"
                className="flex h-full flex-col justify-between p-6"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-sky-foreground">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-serif text-xl font-semibold text-foreground">
                    Pause &amp; Pray Sanctuary
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Step through prayer requests one by one with an optional
                    30s or 1m stillness timer, keyboard shortcuts, and a
                    closing Scripture reflection.
                  </p>
                </div>
                <div className="mt-6">
                  <Button
                    variant="outline"
                    disabled={prayers.length === 0}
                    onClick={() => openPrayerFocus({ source: 'wall' })}
                    className="w-full justify-between sm:w-auto"
                  >
                    <span>Begin a quiet moment</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </SpotlightCard>
            </ScrollReveal>

            {/* Bottom 3-column asymmetric trio (4 + 4 + 4) */}
            <ScrollReveal delay={0.08} className="lg:col-span-4">
              <SpotlightCard
                spotlightColor="rgb(123 181 55 / 0.15)"
                className="h-full p-6"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-leaf-soft text-leaf-foreground">
                  <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-medium text-foreground">
                  Quiet Encouragements
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Let others know you&rsquo;re standing with them—simple
                  one-tap blessings that keep the focus on prayer.
                </p>
              </SpotlightCard>
            </ScrollReveal>

            <ScrollReveal delay={0.12} className="lg:col-span-4">
              <SpotlightCard
                spotlightColor="rgb(234 183 56 / 0.16)"
                className="h-full p-6"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent-foreground">
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-medium text-foreground">
                  Personal Saved List
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Pin requests privately without altering the public wall, then
                  pray through them anytime at{' '}
                  <Link to="/saved" className="font-medium text-primary hover:underline">
                    Saved Prayers
                  </Link>
                  .
                </p>
              </SpotlightCard>
            </ScrollReveal>

            <ScrollReveal delay={0.16} className="lg:col-span-4">
              <SpotlightCard
                spotlightColor="rgb(24 117 112 / 0.15)"
                className="h-full p-6"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-medium text-foreground">
                  Anonymous by Design
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Toggle anonymous sharing to keep your name out of storage and
                  public API responses—with pastoral reporting built in.
                </p>
              </SpotlightCard>
            </ScrollReveal>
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
        onTogglePraying={(id) => void togglePraying(id)}
        onToggleSave={(id) => void toggleSave(id)}
      />
    </div>
  );
}
