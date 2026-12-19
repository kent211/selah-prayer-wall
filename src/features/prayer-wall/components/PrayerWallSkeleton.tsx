import { Skeleton } from '@/components/ui/skeleton';

interface PrayerWallSkeletonProps {
  count?: number;
}

export function PrayerWallSkeleton({ count = 4 }: PrayerWallSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading prayer requests"
      className="grid gap-5 md:grid-cols-2"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="mt-5 space-y-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-3/4" />
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-border/70 pt-4">
            <Skeleton className="h-9 w-36 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
