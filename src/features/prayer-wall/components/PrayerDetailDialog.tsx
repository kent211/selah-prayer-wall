import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PrayerRequestView } from '@/types/prayer';
import { PrayerDetailContent } from './PrayerDetailContent';

interface PrayerDetailDialogProps {
  prayer: PrayerRequestView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTogglePraying: (id: string) => void;
  onToggleSave: (id: string) => void;
}

export function PrayerDetailDialog({
  prayer,
  open,
  onOpenChange,
  onTogglePraying,
  onToggleSave,
}: PrayerDetailDialogProps) {
  return (
    <Dialog open={open && Boolean(prayer)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Prayer Request</DialogTitle>
          <DialogDescription>
            Take a quiet moment to read and lift this request in prayer.
          </DialogDescription>
        </DialogHeader>
        {prayer ? (
          <div className="pt-2">
            <PrayerDetailContent
              prayer={prayer}
              onTogglePraying={onTogglePraying}
              onToggleSave={onToggleSave}
              showDirectLink
              onNavigateAway={() => onOpenChange(false)}
            />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
