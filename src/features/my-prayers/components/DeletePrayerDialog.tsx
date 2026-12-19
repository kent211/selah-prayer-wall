import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePrayers } from '@/hooks/usePrayers';
import type { PrayerRequestView } from '@/types/prayer';

interface DeletePrayerDialogProps {
  prayer: PrayerRequestView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeletePrayerDialog({
  prayer,
  open,
  onOpenChange,
  onDeleted,
}: DeletePrayerDialogProps) {
  const { deletePrayer } = usePrayers();
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleClose = () => {
    if (!isDeleting) {
      setError(null);
      onOpenChange(false);
    }
  };

  const handleDelete = async () => {
    if (!prayer || isDeleting) {
      return;
    }
    setError(null);
    setIsDeleting(true);

    try {
      await deletePrayer(prayer.id);
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete this prayer request right now.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open && Boolean(prayer)}
      onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            Permanently delete request?
          </DialogTitle>
          <DialogDescription>
            This removes the prayer request completely from the database—along
            with its acknowledgments, encouragements, and saved entries—and
            cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {prayer ? (
          <p className="line-clamp-3 rounded-xl border border-border bg-surface-subtle/50 p-3.5 text-sm leading-relaxed text-muted-foreground">
            {prayer.content}
          </p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/25 bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleDelete()}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Deleting...
              </>
            ) : (
              'Delete Permanently'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
