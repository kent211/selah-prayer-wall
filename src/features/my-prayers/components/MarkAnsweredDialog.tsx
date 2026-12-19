import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { usePrayers } from '@/hooks/usePrayers';
import { MAX_PRAISE_NOTE_LENGTH } from '@/lib/constants';
import type { PrayerRequestView } from '@/types/prayer';

interface MarkAnsweredDialogProps {
  prayer: PrayerRequestView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted?: () => void;
}

export function MarkAnsweredDialog({
  prayer,
  open,
  onOpenChange,
  onCompleted,
}: MarkAnsweredDialogProps) {
  const { markAnswered, hasReachedAnsweredLimit, maxAnsweredSlots } =
    usePrayers();
  const [praiseNote, setPraiseNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (!isSubmitting) {
      setError(null);
      onOpenChange(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!prayer || isSubmitting) {
      return;
    }
    setError(null);
    setIsSubmitting(true);

    try {
      await markAnswered({
        prayerRequestId: prayer.id,
        praiseNote,
      });
      setPraiseNote('');
      onOpenChange(false);
      onCompleted?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to mark this prayer as answered right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open && Boolean(prayer)}
      onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2
              className="h-5 w-5 text-leaf-foreground"
              aria-hidden="true"
            />
            Mark as Answered
          </DialogTitle>
          <DialogDescription>
            This moves the prayer to the public Answered Prayers wall (top 20
            most recent) and saves it to your personal Answered Prayers journal
            (up to {maxAnsweredSlots} on this device), freeing up an active
            slot.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pt-1">
          {prayer ? (
            <p className="line-clamp-3 rounded-xl border border-border bg-surface-subtle/50 p-3.5 text-sm leading-relaxed text-muted-foreground">
              {prayer.content}
            </p>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="praise-note">
                Brief gratitude note (optional)
              </Label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {praiseNote.length} / {MAX_PRAISE_NOTE_LENGTH}
              </span>
            </div>
            <Textarea
              id="praise-note"
              rows={3}
              maxLength={MAX_PRAISE_NOTE_LENGTH}
              value={praiseNote}
              onChange={(event) => setPraiseNote(event.target.value)}
              placeholder="Optional: share a brief note of thanks for how God answered..."
              disabled={isSubmitting}
              className="min-h-[96px]"
            />
          </div>

          {hasReachedAnsweredLimit ? (
            <div
              role="alert"
              className="rounded-lg border border-accent/40 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-foreground"
            >
              You already have {maxAnsweredSlots} answered prayers saved on this
              device. Please permanently delete an older answered prayer in My
              Prayers to make room before saving another.
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/25 bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive"
            >
              {error}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || hasReachedAnsweredLimit}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                'Mark as Answered'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
