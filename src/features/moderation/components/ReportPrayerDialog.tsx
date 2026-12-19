import { useState, type FormEvent } from 'react';
import { Flag, Loader2 } from 'lucide-react';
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
import {
  MAX_REPORT_DETAILS_LENGTH,
  REPORT_REASON_OPTIONS,
} from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { ModerationReportReason } from '@/types/prayer';
import { moderationReportSchema } from '../schemas/moderationReportSchema';

interface ReportPrayerDialogProps {
  prayerRequestId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportPrayerDialog({
  prayerRequestId,
  open,
  onOpenChange,
}: ReportPrayerDialogProps) {
  const { reportPrayer } = usePrayers();
  const [reason, setReason] = useState<ModerationReportReason>('inappropriate');
  const [details, setDetails] = useState('');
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
    if (isSubmitting) {
      return;
    }

    const parsed = moderationReportSchema.safeParse({
      prayerRequestId,
      reason,
      details,
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          'Please review your report and try again.',
      );
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await reportPrayer({
        prayerRequestId: parsed.data.prayerRequestId,
        reason: parsed.data.reason,
        details: parsed.data.details,
      });
      setDetails('');
      setReason('inappropriate');
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your report right now. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
            Report a Concern
          </DialogTitle>
          <DialogDescription>
            Help keep our church prayer wall safe and supportive. Reports are
            private and sent for pastoral review.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 pt-1">
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium text-foreground">
              What is the concern?
            </legend>
            <div className="space-y-2">
              {REPORT_REASON_OPTIONS.map((option) => {
                const selected = reason === option.value;
                return (
                  <label
                    key={option.value}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                      selected
                        ? 'border-primary/45 bg-primary-soft/55'
                        : 'border-border bg-surface hover:border-border-strong',
                    )}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={option.value}
                      checked={selected}
                      onChange={() => setReason(option.value)}
                      className="mt-0.5 h-4 w-4 accent-[#187570]"
                    />
                    <span className="leading-snug">
                      <span className="block text-sm font-medium text-foreground">
                        {option.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="report-details">Additional details (optional)</Label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {details.length} / {MAX_REPORT_DETAILS_LENGTH}
              </span>
            </div>
            <Textarea
              id="report-details"
              rows={3}
              maxLength={MAX_REPORT_DETAILS_LENGTH}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Share any context that would help our moderators review this request..."
              disabled={isSubmitting}
              className="min-h-[92px]"
            />
          </div>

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
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending report...
                </>
              ) : (
                'Submit Report'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
