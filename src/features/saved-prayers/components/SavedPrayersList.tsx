import { Link } from 'react-router-dom';
import { Bookmark, Lock } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { PrayerCard } from '@/features/prayer-wall/components/PrayerCard';
import type { PrayerRequestView } from '@/types/prayer';

interface SavedPrayersListProps {
  prayers: PrayerRequestView[];
  onTogglePraying: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenDetails: (prayer: PrayerRequestView) => void;
}

export function SavedPrayersList({
  prayers,
  onTogglePraying,
  onToggleSave,
  onOpenDetails,
}: SavedPrayersListProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-subtle/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-[#56AAAA]"
          aria-hidden="true"
        />
        <p>
          Your saved prayer list is private to this browser and does not change
          the order of the public prayer wall.
        </p>
      </div>

      {prayers.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="You haven't saved any prayer requests."
          description="When you come across a prayer request you want to keep coming back to, select Save and it will appear here."
          action={
            <Button asChild className="btn-tactile-glow rounded-full bg-[#378A8B] font-semibold text-white hover:bg-[#2C7273]">
              <Link to="/wall">Visit Prayer Wall</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {prayers.map((prayer) => (
            <PrayerCard
              key={prayer.id}
              prayer={prayer}
              onTogglePraying={onTogglePraying}
              onToggleSave={onToggleSave}
              onOpenDetails={onOpenDetails}
            />
          ))}
        </div>
      )}
    </div>
  );
}
