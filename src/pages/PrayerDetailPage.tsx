import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, SearchX } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PrayerDetailContent } from '@/features/prayer-wall/components/PrayerDetailContent';
import { usePrayers } from '@/hooks/usePrayers';

export function PrayerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getPrayerById, isLoading, error, refresh, togglePraying, toggleSave } =
    usePrayers();

  const prayer = id ? getPrayerById(id) : undefined;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-foreground">
          <Link to="/wall">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Prayer Wall
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="flex justify-between">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="mt-8 flex gap-3">
            <Skeleton className="h-10 w-44 rounded-lg" />
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void refresh()} />
      ) : !prayer ? (
        <EmptyState
          icon={SearchX}
          title="Prayer request not found"
          description="This prayer request may have been removed or is not available in this browser."
          action={
            <Button asChild>
              <Link to="/wall">Visit Prayer Wall</Link>
            </Button>
          }
        />
      ) : (
        <article className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
          <h1 className="sr-only">Prayer Request Details</h1>
          <PrayerDetailContent
            prayer={prayer}
            onTogglePraying={(prayerId) => void togglePraying(prayerId)}
            onToggleSave={(prayerId) => void toggleSave(prayerId)}
            onNavigateAway={() => navigate('/my-prayers')}
          />
        </article>
      )}
    </div>
  );
}
