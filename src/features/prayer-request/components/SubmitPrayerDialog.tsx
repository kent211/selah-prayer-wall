import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePrayers } from '@/hooks/usePrayers';
import { CATEGORY_TONES } from '@/lib/constants';
import type { PrayerRequestView } from '@/types/prayer';
import { PrayerRequestForm } from './PrayerRequestForm';

export function SubmitPrayerDialog() {
  const {
    isSubmitDialogOpen,
    submitInitialCategory,
    submitInitialContent,
    submitInitialAnonymous,
    closeSubmitDialog,
    submitPrayer,
    activeSlotCount,
    maxActiveSlots,
    hasReachedActiveLimit,
  } = usePrayers();
  const navigate = useNavigate();
  const [submittedPrayer, setSubmittedPrayer] =
    useState<PrayerRequestView | null>(null);

  useEffect(() => {
    if (!isSubmitDialogOpen) {
      const timer = setTimeout(() => {
        setSubmittedPrayer(null);
      }, 200);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isSubmitDialogOpen]);

  const handleClose = () => {
    closeSubmitDialog();
  };

  const handleViewWall = () => {
    closeSubmitDialog();
    navigate('/wall');
  };

  const handleManageMyPrayers = () => {
    closeSubmitDialog();
    navigate('/my-prayers');
  };

  return (
    <Dialog
      open={isSubmitDialogOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <DialogContent className="max-w-xl p-5 sm:p-6">
        {submittedPrayer ? (
          <div className="py-4 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-leaf-soft text-leaf-foreground">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <DialogHeader className="items-center pr-0 text-center">
              <DialogTitle className="max-w-sm text-2xl">
                Your prayer request has been shared. You are not alone.
              </DialogTitle>
              <DialogDescription className="max-w-md pt-1.5">
                Thank you for trusting ICOC East Pasig. Our church family can
                now stand with you in prayer.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-5 rounded-xl border border-border bg-surface-subtle/60 p-4 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {submittedPrayer.isAnonymous
                    ? 'Anonymous'
                    : submittedPrayer.displayName}
                </span>
                <Badge variant={CATEGORY_TONES[submittedPrayer.category]}>
                  {submittedPrayer.category}
                </Badge>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {submittedPrayer.content}
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
              <Button variant="outline" onClick={handleClose}>
                Done
              </Button>
              <Button onClick={handleViewWall}>
                View on Prayer Wall
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : hasReachedActiveLimit ? (
          <div className="py-4 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-foreground">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <DialogHeader className="items-center pr-0 text-center">
              <DialogTitle className="max-w-sm text-2xl">
                Active prayer limit reached ({activeSlotCount} / {maxActiveSlots})
              </DialogTitle>
              <DialogDescription className="max-w-md pt-1.5">
                Each device may have up to {maxActiveSlots} active prayer
                requests at a time. Mark a prayer as answered or permanently
                delete an older request to share a new one.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-center">
              <Button variant="outline" onClick={handleClose}>
                Close
              </Button>
              <Button onClick={handleManageMyPrayers}>
                Manage My Prayers
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <DialogTitle>Share a Prayer Request</DialogTitle>
                <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {activeSlotCount} / {maxActiveSlots} active on this device
                </span>
              </div>
              <DialogDescription>
                Share openly or stay anonymous—no account required.
              </DialogDescription>
            </DialogHeader>
            <div className="pt-0.5">
              <PrayerRequestForm
                initialCategory={submitInitialCategory}
                initialContent={submitInitialContent}
                initialAnonymous={submitInitialAnonymous}
                onSubmitPrayer={submitPrayer}
                onSuccess={(created) => setSubmittedPrayer(created)}
                onCancel={handleClose}
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
