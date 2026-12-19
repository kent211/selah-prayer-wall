import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FilterX,
  HandHeart,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AnsweredPrayerCard } from '@/features/prayer-wall/components/AnsweredPrayerCard';
import { CategoryFilterBar } from '@/features/prayer-wall/components/CategoryFilterBar';
import { PrayerCard } from '@/features/prayer-wall/components/PrayerCard';
import { PrayerDetailDialog } from '@/features/prayer-wall/components/PrayerDetailDialog';
import { PrayerWallSkeleton } from '@/features/prayer-wall/components/PrayerWallSkeleton';
import { usePrayers } from '@/hooks/usePrayers';
import { cn } from '@/lib/utils';
import type {
  PrayerFilterCategory,
  PrayerRequestView,
  PrayerSortOption,
} from '@/types/prayer';

type ViewDensity = 'grid' | 'list';
type WallTab = 'active' | 'answered';

export function PrayerWallPage() {
  const {
    prayers,
    answeredPrayers,
    isLoading,
    error,
    refresh,
    openSubmitDialog,
    openPrayerFocus,
    togglePraying,
    toggleSave,
  } = usePrayers();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: WallTab =
    searchParams.get('tab') === 'answered' ? 'answered' : 'active';
  const [selectedCategory, setSelectedCategory] =
    useState<PrayerFilterCategory>('All');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') ?? '');
  const [sortBy, setSortBy] = useState<PrayerSortOption>('newest');
  const [viewMode, setViewMode] = useState<ViewDensity>('grid');
  const [selectedPrayerId, setSelectedPrayerId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleTabChange = useCallback(
    (nextTab: WallTab) => {
      const next = new URLSearchParams(searchParams);
      if (nextTab === 'answered') {
        next.set('tab', 'answered');
      } else {
        next.delete('tab');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    const queryFromUrl = searchParams.get('q');
    if (queryFromUrl !== null && queryFromUrl !== searchQuery) {
      setSearchQuery(queryFromUrl);
    }
    // Sync only when URL query parameter changes externally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Press "/" anywhere outside an input/textarea to jump straight to search
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPrayers = useMemo(() => {
    const byCategory =
      selectedCategory === 'All'
        ? prayers
        : prayers.filter((prayer) => prayer.category === selectedCategory);

    const bySearch = normalizedQuery
      ? byCategory.filter((prayer) => {
          const authorText = prayer.isAnonymous
            ? 'anonymous'
            : (prayer.displayName ?? '').toLowerCase();
          return (
            prayer.content.toLowerCase().includes(normalizedQuery) ||
            authorText.includes(normalizedQuery) ||
            prayer.category.toLowerCase().includes(normalizedQuery)
          );
        })
      : byCategory;

    const sorted = [...bySearch];
    if (sortBy === 'needs-prayer') {
      sorted.sort((a, b) => a.prayingCount - b.prayingCount);
    } else if (sortBy === 'most-prayed') {
      sorted.sort((a, b) => b.prayingCount - a.prayingCount);
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    return sorted;
  }, [prayers, selectedCategory, normalizedQuery, sortBy]);

  const filteredAnsweredPrayers = useMemo(() => {
    const byCategory =
      selectedCategory === 'All'
        ? answeredPrayers
        : answeredPrayers.filter((prayer) => prayer.category === selectedCategory);

    if (!normalizedQuery) {
      return byCategory;
    }

    return byCategory.filter((prayer) => {
      const authorText = prayer.isAnonymous
        ? 'anonymous'
        : (prayer.displayName ?? '').toLowerCase();
      return (
        prayer.content.toLowerCase().includes(normalizedQuery) ||
        (prayer.praiseNote ?? '').toLowerCase().includes(normalizedQuery) ||
        authorText.includes(normalizedQuery) ||
        prayer.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [answeredPrayers, selectedCategory, normalizedQuery]);

  const selectedPrayer = selectedPrayerId
    ? prayers.find((item) => item.id === selectedPrayerId) ?? null
    : null;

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

  const hasSearchFilter = normalizedQuery.length > 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Compact Page Header */}
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold text-foreground sm:text-[2.15rem]">
            Community Prayer Wall
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ICOC East Pasig &middot;{' '}
            {isLoading
              ? 'Loading requests...'
              : `${prayers.length} active ${prayers.length === 1 ? 'request' : 'requests'}`}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {prayers.length > 0 ? (
            <Button
              variant="outline"
              size="default"
              onClick={() => openPrayerFocus({ source: 'wall' })}
              className="w-full sm:w-auto"
            >
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              Pause &amp; Pray
            </Button>
          ) : null}
          <Button
            onClick={() => openSubmitDialog()}
            size="default"
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Share a Prayer Request
          </Button>
        </div>
      </header>

      {/* Segmented Wall Tabs: Active Requests vs Public Top-20 Answered Prayers */}
      <div
        role="tablist"
        aria-label="Prayer wall views"
        className="mt-6 inline-flex flex-wrap rounded-xl border border-border bg-surface-subtle/70 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'active'}
          onClick={() => handleTabChange('active')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer',
            activeTab === 'active'
              ? 'bg-surface text-primary shadow-[var(--shadow-subtle)]'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <HandHeart className="h-4 w-4" aria-hidden="true" />
          <span>Active Requests ({prayers.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'answered'}
          onClick={() => handleTabChange('answered')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer',
            activeTab === 'answered'
              ? 'bg-surface text-leaf-foreground shadow-[var(--shadow-subtle)]'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Answered Prayers ({answeredPrayers.length})</span>
        </button>
      </div>

      {/* Praise Wall Banner when viewing Answered Prayers */}
      {activeTab === 'answered' ? (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-leaf/30 bg-leaf-soft/50 px-4 py-3 text-sm text-foreground">
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0 text-leaf-foreground"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <span className="font-semibold text-leaf-foreground">
              Praise Wall
            </span>{' '}
            &mdash; Top 20 most recent answered prayers from ICOC East Pasig,
            ordered by date answered.
          </p>
        </div>
      ) : null}

      {/* Unified Compact Toolbar */}
      <section
        aria-label="Search, sort, and view options"
        className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
      >
        <div className="relative w-full md:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(event) => {
              const next = event.target.value;
              setSearchQuery(next);
              const params = new URLSearchParams(searchParams);
              if (next.trim()) {
                params.set('q', next);
              } else {
                params.delete('q');
              }
              setSearchParams(params, { replace: true });
            }}
            placeholder="Search by keyword or name..."
            aria-label="Search prayer requests"
            className="h-9 pl-9 pr-12"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                const params = new URLSearchParams(searchParams);
                params.delete('q');
                setSearchParams(params, { replace: true });
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-surface-subtle hover:text-foreground cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5 md:justify-end">
          {activeTab === 'active' ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor="sort-prayers"
                className="shrink-0 text-xs font-medium text-muted-foreground"
              >
                Sort
              </label>
              <Select
                value={sortBy}
                onValueChange={(value) => setSortBy(value as PrayerSortOption)}
              >
                <SelectTrigger id="sort-prayers" className="h-9 w-[160px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="needs-prayer">Needs prayer</SelectItem>
                  <SelectItem value="most-prayed">Most prayed for</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <span className="text-xs font-medium text-muted-foreground">
              Sorted by date answered (newest first)
            </span>
          )}

          <div
            role="group"
            aria-label="Layout view"
            className="inline-flex rounded-lg border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'grid'}
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-primary-soft text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-primary-soft text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Category Filter */}
      <section aria-label="Category filters" className="mt-3.5">
        <CategoryFilterBar
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          prayers={activeTab === 'active' ? prayers : answeredPrayers}
        />
      </section>

      {/* Prayer Wall Feed */}
      <section
        aria-label={
          activeTab === 'active' ? 'Prayer requests' : 'Answered prayers'
        }
        className="mt-6"
      >
        {isLoading ? (
          <PrayerWallSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : activeTab === 'answered' ? (
          answeredPrayers.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No answered prayers shared yet."
              description="When God answers a prayer, mark it as answered from My Prayers to celebrate His faithfulness with our church family."
            />
          ) : filteredAnsweredPrayers.length === 0 ? (
            <EmptyState
              icon={FilterX}
              title={
                hasSearchFilter
                  ? 'No answered prayers match your search.'
                  : 'No answered prayers found in this category.'
              }
              description="Try another keyword or clear your filters to see the latest answered prayers."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    const params = new URLSearchParams(searchParams);
                    params.delete('q');
                    setSearchParams(params, { replace: true });
                  }}
                >
                  Show all answered prayers
                </Button>
              }
            />
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid gap-4 md:grid-cols-2 lg:grid-cols-3'
                  : 'mx-auto max-w-3xl space-y-3'
              }
            >
              {filteredAnsweredPrayers.map((prayer) => (
                <AnsweredPrayerCard
                  key={prayer.id}
                  prayer={prayer}
                  density={viewMode}
                />
              ))}
            </div>
          )
        ) : prayers.length === 0 ? (
          <EmptyState
            icon={HandHeart}
            title="No prayer requests yet. Be the first to share."
            description="Your request can be shared openly or anonymously. Our church family is here to pray with you."
            action={
              <Button onClick={() => openSubmitDialog()}>
                Share a Prayer Request
              </Button>
            }
          />
        ) : filteredPrayers.length === 0 ? (
          <EmptyState
            icon={FilterX}
            title={
              hasSearchFilter
                ? 'No prayer requests match your search.'
                : 'No requests found in this category.'
            }
            description={
              hasSearchFilter
                ? 'Try a different keyword or clear your filters to browse every request.'
                : `There are no prayer requests under ${selectedCategory} right now. You can browse all requests or be the first to share one here.`
            }
            action={
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                >
                  Show all requests
                </Button>
                <Button
                  onClick={() =>
                    openSubmitDialog(
                      selectedCategory === 'All' ? undefined : selectedCategory,
                    )
                  }
                >
                  Share a Prayer Request
                </Button>
              </>
            }
          />
        ) : (
          <>
            <p className="sr-only" aria-live="polite">
              Showing {filteredPrayers.length}{' '}
              {filteredPrayers.length === 1 ? 'prayer request' : 'prayer requests'}
              {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}.
            </p>
            <div
              className={
                viewMode === 'grid'
                  ? 'grid gap-4 md:grid-cols-2 lg:grid-cols-3'
                  : 'mx-auto max-w-3xl space-y-3'
              }
            >
              {filteredPrayers.map((prayer) => (
                <PrayerCard
                  key={prayer.id}
                  prayer={prayer}
                  density={viewMode}
                  onTogglePraying={handleTogglePraying}
                  onToggleSave={handleToggleSave}
                  onOpenDetails={handleOpenDetails}
                  onOpenFocus={handleOpenFocus}
                />
              ))}
            </div>
          </>
        )}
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
