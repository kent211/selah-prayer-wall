import { lazy, Suspense, useState } from 'react';
import {
  CheckCircle2,
  HandHeart,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PrayerWallSkeleton } from '@/features/prayer-wall/components/PrayerWallSkeleton';
import { usePrayers } from '@/hooks/usePrayers';
import { CATEGORY_TONES } from '@/lib/constants';
import { cn, formatFullDate, formatRelativeDate } from '@/lib/utils';
import type { PrayerRequestView } from '@/types/prayer';

const MarkAnsweredDialog = lazy(() =>
  import('@/features/my-prayers/components/MarkAnsweredDialog').then((module) => ({
    default: module.MarkAnsweredDialog,
  })),
);

const DeletePrayerDialog = lazy(() =>
  import('@/features/my-prayers/components/DeletePrayerDialog').then((module) => ({
    default: module.DeletePrayerDialog,
  })),
);

type MyPrayersTab = 'active' | 'answered';

export function MyPrayersPage() {
  const {
    myActivePrayers,
    myAnsweredPrayers,
    activeSlotCount,
    maxActiveSlots,
    hasReachedActiveLimit,
    answeredSlotCount,
    maxAnsweredSlots,
    hasReachedAnsweredLimit,
    isLoading,
    error,
    refresh,
    openSubmitDialog,
  } = usePrayers();

  const [tab, setTab] = useState<MyPrayersTab>('active');
  const [markTarget, setMarkTarget] = useState<PrayerRequestView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrayerRequestView | null>(null);

  const slotPercent = Math.min(100, Math.round((activeSlotCount / maxActiveSlots) * 100));
  const answeredPercent = Math.min(
    100,
    Math.round((answeredSlotCount / maxAnsweredSlots) * 100),
  );
  const activeList = tab === 'active' ? myActivePrayers : myAnsweredPrayers;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
            My Prayers
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Track the requests shared from this device, celebrate answered
            prayers, and remove requests permanently anytime.
          </p>
        </div>

        <Button
          onClick={() => openSubmitDialog()}
          size="lg"
          disabled={hasReachedActiveLimit}
          className="btn-tactile-glow w-full rounded-full bg-[#378A8B] font-semibold text-white hover:bg-[#2C7273] sm:w-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Post a Prayer Request
        </Button>
      </header>

      {/* Per-device active or answered journal quota meter */}
      {tab === 'active' ? (
        <section
          aria-label="Active request limit for this device"
          className="mt-7 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-subtle)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="inline-flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>
                {activeSlotCount} of {maxActiveSlots} active prayer requests used
                on this device
              </span>
            </div>
            <span
              className={cn(
                'text-xs font-medium tabular-nums',
                hasReachedActiveLimit ? 'text-accent-foreground' : 'text-primary',
              )}
            >
              {hasReachedActiveLimit
                ? 'Limit reached — mark answered or delete to add more'
                : `${maxActiveSlots - activeSlotCount} ${maxActiveSlots - activeSlotCount === 1 ? 'slot' : 'slots'} available`}
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                hasReachedActiveLimit ? 'bg-accent' : 'bg-primary',
              )}
              style={{ width: `${slotPercent}%` }}
            />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
            Limiting active posts helps prevent spam and keeps our community
            database clean and sustainable.
          </p>
        </section>
      ) : (
        <section
          aria-label="Answered prayers journal limit for this device"
          className="mt-7 rounded-2xl border border-leaf/30 bg-surface p-5 shadow-[var(--shadow-subtle)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="inline-flex items-center gap-2 font-medium text-foreground">
              <Sparkles
                className="h-4 w-4 text-leaf-foreground"
                aria-hidden="true"
              />
              <span>
                {answeredSlotCount} of {maxAnsweredSlots} answered prayers saved
                on this device
              </span>
            </div>
            <span
              className={cn(
                'text-xs font-medium tabular-nums',
                hasReachedAnsweredLimit
                  ? 'text-accent-foreground'
                  : 'text-leaf-foreground',
              )}
            >
              {hasReachedAnsweredLimit
                ? 'Journal full — delete an older entry to save more'
                : `${maxAnsweredSlots - answeredSlotCount} ${maxAnsweredSlots - answeredSlotCount === 1 ? 'slot' : 'slots'} remaining`}
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                hasReachedAnsweredLimit ? 'bg-accent' : 'bg-leaf',
              )}
              style={{ width: `${answeredPercent}%` }}
            />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
            Keep up to {maxAnsweredSlots} answered prayers here to remember what
            you prayed for and celebrate God&rsquo;s faithfulness. Delete older
            entries permanently anytime to make room.
          </p>
        </section>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="My prayer request views"
        className="mt-8 grid w-full grid-cols-2 rounded-xl border border-border bg-surface-subtle/70 p-1 sm:inline-flex sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={cn(
            'min-h-[40px] rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-4 sm:text-sm cursor-pointer',
            tab === 'active'
              ? 'bg-surface text-primary shadow-[var(--shadow-subtle)]'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Active ({activeSlotCount} / {maxActiveSlots})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'answered'}
          onClick={() => setTab('answered')}
          className={cn(
            'min-h-[40px] rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-4 sm:text-sm cursor-pointer',
            tab === 'answered'
              ? 'bg-surface text-leaf-foreground shadow-[var(--shadow-subtle)]'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Answered ({answeredSlotCount} / {maxAnsweredSlots})
        </button>
      </div>

      {/* List */}
      <section className="mt-6">
        {isLoading ? (
          <PrayerWallSkeleton count={2} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void refresh()} />
        ) : activeList.length === 0 ? (
          tab === 'active' ? (
            <EmptyState
              icon={HandHeart}
              title="No active prayer requests from this device."
              description="Requests you share—named or anonymous—will appear here so you can mark them answered or remove them anytime."
              action={
                <Button
                  onClick={() => openSubmitDialog()}
                  className="btn-tactile-glow rounded-full bg-[#378A8B] font-semibold text-white hover:bg-[#2C7273]"
                >
                  Post a Prayer Request
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No answered prayers recorded yet."
              description="When God answers a request, mark it as answered from your Active tab. It will stay here as a quiet reminder of His faithfulness."
            />
          )
        ) : (
          <div className="space-y-4">
            {activeList.map((prayer) => {
              const isAnswered = prayer.status === 'answered';
              return (
                <article
                  key={prayer.id}
                  className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {prayer.isAnonymous
                            ? 'Anonymous'
                            : prayer.displayName ?? 'Anonymous'}
                        </span>
                        <Badge variant={CATEGORY_TONES[prayer.category]}>
                          {prayer.category}
                        </Badge>
                        {isAnswered ? (
                          <Badge variant="leaf">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Answered
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Shared{' '}
                        <time
                          dateTime={prayer.createdAt}
                          title={formatFullDate(prayer.createdAt)}
                        >
                          {formatRelativeDate(prayer.createdAt)}
                        </time>
                        {isAnswered && prayer.answeredAt ? (
                          <>
                            <span aria-hidden="true"> &middot; </span>
                            Answered{' '}
                            <time
                              dateTime={prayer.answeredAt}
                              title={formatFullDate(prayer.answeredAt)}
                            >
                              {formatRelativeDate(prayer.answeredAt)}
                            </time>
                          </>
                        ) : null}
                      </p>
                    </div>

                    {prayer.prayingCount > 0 ? (
                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#56AAAA]/35 bg-primary-soft/90 px-3 py-1 text-xs font-medium text-[#226B6C]">
                        <HandHeart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {prayer.prayingCount}{' '}
                          {prayer.prayingCount === 1 ? 'person' : 'people'}{' '}
                          {isAnswered
                            ? 'prayed with you'
                            : prayer.prayingCount === 1
                              ? 'is praying with you'
                              : 'are praying with you'}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-[#226B6C]/40"
                        >
                          &middot;
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#226B6C]/85">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Only visible to you
                        </span>
                      </div>
                    ) : !isAnswered ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <HandHeart
                          className="h-3.5 w-3.5 shrink-0 text-[#56AAAA]"
                          aria-hidden="true"
                        />
                        Shared with the community &middot; others may already be
                        praying quietly
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-4 whitespace-pre-line break-words text-[0.95rem] leading-[1.68] text-foreground">
                    {prayer.content}
                  </p>

                  {isAnswered && prayer.praiseNote ? (
                    <div className="mt-4 rounded-xl border border-leaf/25 bg-leaf-soft/60 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-leaf-foreground">
                        Gratitude note
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">
                        {prayer.praiseNote}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-col-reverse gap-2 border-t border-border/80 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
                    {!isAnswered ? (
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() => setMarkTarget(prayer)}
                        className="w-full sm:w-auto"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Mark Answered
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(prayer)}
                      className="w-full text-destructive hover:bg-destructive-soft hover:text-destructive sm:w-auto"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete Permanently
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {markTarget ? (
        <Suspense fallback={null}>
          <MarkAnsweredDialog
            prayer={markTarget}
            open={Boolean(markTarget)}
            onOpenChange={(open) => {
              if (!open) {
                setMarkTarget(null);
              }
            }}
            onCompleted={() => setTab('answered')}
          />
        </Suspense>
      ) : null}

      {deleteTarget ? (
        <Suspense fallback={null}>
          <DeletePrayerDialog
            prayer={deleteTarget}
            open={Boolean(deleteTarget)}
            onOpenChange={(open) => {
              if (!open) {
                setDeleteTarget(null);
              }
            }}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
