import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { PrayerDetailDialog } from '@/features/prayer-wall/components/PrayerDetailDialog';
import { PrayerWallSkeleton } from '@/features/prayer-wall/components/PrayerWallSkeleton';
import { SavedPrayersList } from '@/features/saved-prayers/components/SavedPrayersList';
import { usePrayers } from '@/hooks/usePrayers';
import type { PrayerRequestView } from '@/types/prayer';

export function SavedPrayersPage() {
  const {
    savedPrayers,
    prayers,
    isLoading,
    error,
    refresh,
    togglePraying,
    toggleSave,
  } = usePrayers();

  const [selectedPrayerId, setSelectedPrayerId] = useState<string | null>(null);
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            Saved Prayers
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Your personal list of requests to revisit and lift up in your own
            time.
          </p>
        </div>

        <Button
          asChild
          variant="outline"
          className="w-full rounded-full sm:w-auto"
        >
          <Link to="/wall">
            Browse Prayer Wall
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </header>

      <section className="mt-8">
        {isLoading ? (
          <PrayerWallSkeleton count={2} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : (
          <SavedPrayersList
            prayers={savedPrayers}
            onTogglePraying={handleTogglePraying}
            onToggleSave={handleToggleSave}
            onOpenDetails={handleOpenDetails}
          />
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
        onTogglePraying={handleTogglePraying}
        onToggleSave={handleToggleSave}
      />
    </div>
  );
}
