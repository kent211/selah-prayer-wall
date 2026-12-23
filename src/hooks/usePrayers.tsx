import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import {
  MAX_ACTIVE_PRAYERS_PER_DEVICE,
  MAX_ANSWERED_PRAYERS_PER_DEVICE,
  PUBLIC_ANSWERED_PRAYERS_LIMIT,
} from '@/lib/constants';
import type {
  LiveSyncStatus,
  PrayerRepository,
  PrayerSnapshot,
} from '@/services/prayerRepository';
import {
  activeStorageMode,
  prayerRepository as defaultRepository,
} from '@/services';
import type {
  CreateModerationReportInput,
  CreatePrayerInput,
  EncouragementMessage,
  MarkPrayerAnsweredInput,
  PrayerCategory,
  PrayerRequestView,
} from '@/types/prayer';

export type PrayerFocusSource = 'wall' | 'saved';

export interface PrayerFocusState {
  open: boolean;
  source: PrayerFocusSource;
  initialPrayerId: string | null;
}

export interface SubmitDialogDraft {
  category?: PrayerCategory;
  content?: string;
  isAnonymous?: boolean;
}

const SWR_CACHE_KEY = 'selah_swr_snapshot_v1';
const USE_SWR_CACHE =
  import.meta.env.MODE !== 'test' && activeStorageMode === 'supabase';

function readCachedSnapshot(): PrayerSnapshot | null {
  if (!USE_SWR_CACHE || typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SWR_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PrayerSnapshot>;
    if (
      Array.isArray(parsed.prayers) &&
      Array.isArray(parsed.savedOrderIds) &&
      Array.isArray(parsed.myPrayers)
    ) {
      return {
        prayers: parsed.prayers,
        answeredPrayers: Array.isArray(parsed.answeredPrayers)
          ? parsed.answeredPrayers
          : [],
        savedOrderIds: parsed.savedOrderIds,
        myPrayers: parsed.myPrayers,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedSnapshot(snapshot: PrayerSnapshot): void {
  if (!USE_SWR_CACHE || typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.setItem(SWR_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
}

interface PrayerContextValue {
  prayers: PrayerRequestView[];
  answeredPrayers: PrayerRequestView[];
  savedPrayers: PrayerRequestView[];
  myPrayers: PrayerRequestView[];
  myActivePrayers: PrayerRequestView[];
  myAnsweredPrayers: PrayerRequestView[];
  activeSlotCount: number;
  maxActiveSlots: number;
  hasReachedActiveLimit: boolean;
  answeredSlotCount: number;
  maxAnsweredSlots: number;
  hasReachedAnsweredLimit: boolean;
  isLoading: boolean;
  liveStatus: LiveSyncStatus;
  error: string | null;
  isSubmitDialogOpen: boolean;
  submitInitialCategory: PrayerCategory | null;
  submitInitialContent: string;
  submitInitialAnonymous: boolean;
  prayerFocus: PrayerFocusState;
  openSubmitDialog: (initial?: PrayerCategory | SubmitDialogDraft) => void;
  closeSubmitDialog: () => void;
  openPrayerFocus: (options?: {
    source?: PrayerFocusSource;
    initialPrayerId?: string | null;
  }) => void;
  closePrayerFocus: () => void;
  refresh: () => Promise<void>;
  submitPrayer: (input: CreatePrayerInput) => Promise<PrayerRequestView>;
  markAnswered: (input: MarkPrayerAnsweredInput) => Promise<PrayerRequestView>;
  deletePrayer: (prayerRequestId: string) => Promise<void>;
  togglePraying: (prayerRequestId: string) => Promise<void>;
  toggleSave: (prayerRequestId: string) => Promise<void>;
  selectEncouragement: (
    prayerRequestId: string,
    message: EncouragementMessage,
  ) => Promise<void>;
  reportPrayer: (input: CreateModerationReportInput) => Promise<void>;
  getPrayerById: (id: string) => PrayerRequestView | undefined;
}

const PrayerContext = createContext<PrayerContextValue | null>(null);

interface PrayerProviderProps {
  children: ReactNode;
  repository?: PrayerRepository;
}

export function PrayerProvider({
  children,
  repository = defaultRepository,
}: PrayerProviderProps) {
  const initialCache = useMemo(
    () => (repository === defaultRepository ? readCachedSnapshot() : null),
    [repository],
  );
  const [prayers, setPrayers] = useState<PrayerRequestView[]>(
    () => initialCache?.prayers ?? [],
  );
  const [answeredPrayers, setAnsweredPrayers] = useState<PrayerRequestView[]>(
    () => initialCache?.answeredPrayers ?? [],
  );
  const [myPrayers, setMyPrayers] = useState<PrayerRequestView[]>(
    () => initialCache?.myPrayers ?? [],
  );
  const [savedOrderIds, setSavedOrderIds] = useState<string[]>(
    () => initialCache?.savedOrderIds ?? [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache);
  const [liveStatus, setLiveStatus] = useState<LiveSyncStatus>(() =>
    activeStorageMode === 'supabase' ? 'connecting' : 'polling',
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState<boolean>(false);
  const [submitInitialCategory, setSubmitInitialCategory] =
    useState<PrayerCategory | null>(null);
  const [submitInitialContent, setSubmitInitialContent] = useState<string>('');
  const [submitInitialAnonymous, setSubmitInitialAnonymous] =
    useState<boolean>(false);
  const [prayerFocus, setPrayerFocus] = useState<PrayerFocusState>({
    open: false,
    source: 'wall',
    initialPrayerId: null,
  });
  const inFlightActionsRef = useRef<Set<string>>(new Set());
  const lastRefreshAtRef = useRef<number>(0);
  const lastLocalMutationAtRef = useRef<number>(0);
  const lastSnapshotKeyRef = useRef<string>(
    initialCache ? JSON.stringify(initialCache) : '',
  );

  const loadData = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }
      try {
        let nextSnapshot: PrayerSnapshot;
        if (typeof repository.loadSnapshot === 'function') {
          nextSnapshot = await repository.loadSnapshot();
        } else {
          const [allPrayers, allAnswered, saved, mine] = await Promise.all([
            repository.listPrayers(),
            repository.listAnsweredPrayers(PUBLIC_ANSWERED_PRAYERS_LIMIT),
            repository.listSavedPrayers(),
            repository.listMyPrayers(),
          ]);
          nextSnapshot = {
            prayers: allPrayers,
            answeredPrayers: allAnswered,
            savedOrderIds: saved.map((item) => item.id),
            myPrayers: mine,
          };
        }

        const nextKey = JSON.stringify(nextSnapshot);
        if (!silent || nextKey !== lastSnapshotKeyRef.current) {
          lastSnapshotKeyRef.current = nextKey;
          setPrayers(nextSnapshot.prayers);
          setAnsweredPrayers(nextSnapshot.answeredPrayers);
          setSavedOrderIds(nextSnapshot.savedOrderIds);
          setMyPrayers(nextSnapshot.myPrayers);
          if (repository === defaultRepository) {
            writeCachedSnapshot(nextSnapshot);
          }
        }
        lastRefreshAtRef.current = Date.now();
      } catch (err) {
        if (!silent) {
          const message =
            err instanceof Error
              ? err.message
              : 'We could not load prayer requests right now. Please try again.';
          setError(message);
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [repository],
  );

  useEffect(() => {
    void loadData({ silent: Boolean(initialCache) });
  }, [loadData, initialCache]);

  useEffect(() => {
    const unsubscribe = repository.subscribeToChanges?.(() => {
      if (Date.now() - lastLocalMutationAtRef.current < 1_200) {
        return;
      }
      void loadData({ silent: true });
    }, setLiveStatus);

    const handleVisibilityOrFocus = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      if (Date.now() - lastRefreshAtRef.current >= 5_000) {
        void loadData({ silent: true });
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisibilityOrFocus);
    }

    return () => {
      unsubscribe?.();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisibilityOrFocus);
      }
    };
  }, [repository, loadData]);

  // Adaptive visible-tab background polling as a safety net alongside Realtime
  useEffect(() => {
    if (
      import.meta.env.MODE === 'test' ||
      activeStorageMode !== 'supabase' ||
      typeof window === 'undefined'
    ) {
      return undefined;
    }

    const intervalMs = liveStatus === 'live' ? 120_000 : 12_000;
    const timer = window.setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      void loadData({ silent: true });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [liveStatus, loadData]);

  const refresh = useCallback(async () => {
    await loadData({ silent: false });
  }, [loadData]);

  const openSubmitDialog = useCallback(
    (initial?: PrayerCategory | SubmitDialogDraft) => {
      if (typeof initial === 'string') {
        setSubmitInitialCategory(initial);
        setSubmitInitialContent('');
        setSubmitInitialAnonymous(false);
      } else if (initial) {
        setSubmitInitialCategory(initial.category ?? null);
        setSubmitInitialContent(initial.content ?? '');
        setSubmitInitialAnonymous(Boolean(initial.isAnonymous));
      } else {
        setSubmitInitialCategory(null);
        setSubmitInitialContent('');
        setSubmitInitialAnonymous(false);
      }
      setIsSubmitDialogOpen(true);
    },
    [],
  );

  const closeSubmitDialog = useCallback(() => {
    setIsSubmitDialogOpen(false);
    setSubmitInitialCategory(null);
    setSubmitInitialContent('');
    setSubmitInitialAnonymous(false);
  }, []);

  const openPrayerFocus = useCallback(
    (options?: { source?: PrayerFocusSource; initialPrayerId?: string | null }) => {
      setPrayerFocus({
        open: true,
        source: options?.source ?? 'wall',
        initialPrayerId: options?.initialPrayerId ?? null,
      });
    },
    [],
  );

  const closePrayerFocus = useCallback(() => {
    setPrayerFocus((prev) => ({ ...prev, open: false }));
  }, []);

  const submitPrayer = useCallback(
    async (input: CreatePrayerInput): Promise<PrayerRequestView> => {
      lastLocalMutationAtRef.current = Date.now();
      const created = await repository.createPrayer(input);
      lastLocalMutationAtRef.current = Date.now();
      setPrayers((prev) => [created, ...prev]);
      setMyPrayers((prev) => [created, ...prev]);
      toast.success('Your prayer request has been posted.', {
        description: 'You are not alone.',
      });
      return created;
    },
    [repository],
  );

  const markAnswered = useCallback(
    async (input: MarkPrayerAnsweredInput): Promise<PrayerRequestView> => {
      lastLocalMutationAtRef.current = Date.now();
      const updated = await repository.markPrayerAnswered(input);
      lastLocalMutationAtRef.current = Date.now();
      setPrayers((prev) => prev.filter((item) => item.id !== updated.id));
      setSavedOrderIds((prev) => prev.filter((id) => id !== updated.id));
      setAnsweredPrayers((prev) =>
        [updated, ...prev.filter((item) => item.id !== updated.id)].slice(
          0,
          PUBLIC_ANSWERED_PRAYERS_LIMIT,
        ),
      );
      setMyPrayers((prev) => {
        const exists = prev.some((item) => item.id === updated.id);
        return exists
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : [updated, ...prev];
      });
      toast.success('Praise God! Marked as answered.', {
        description: 'An active prayer slot on this device is now free.',
      });
      return updated;
    },
    [repository],
  );

  const deletePrayer = useCallback(
    async (prayerRequestId: string): Promise<void> => {
      lastLocalMutationAtRef.current = Date.now();
      await repository.deletePrayerPermanently(prayerRequestId);
      lastLocalMutationAtRef.current = Date.now();
      setPrayers((prev) => prev.filter((item) => item.id !== prayerRequestId));
      setAnsweredPrayers((prev) =>
        prev.filter((item) => item.id !== prayerRequestId),
      );
      setSavedOrderIds((prev) => prev.filter((id) => id !== prayerRequestId));
      setMyPrayers((prev) => prev.filter((item) => item.id !== prayerRequestId));
      toast.success('Prayer request permanently deleted.');
    },
    [repository],
  );

  const togglePraying = useCallback(
    async (prayerRequestId: string): Promise<void> => {
      const actionKey = `pray:${prayerRequestId}`;
      if (inFlightActionsRef.current.has(actionKey)) {
        return;
      }
      const snapshot = prayers;
      const target = prayers.find((item) => item.id === prayerRequestId);
      if (!target) {
        return;
      }

      inFlightActionsRef.current.add(actionKey);
      const optimisticHasPrayed = !target.hasPrayed;
      const optimisticCount = Math.max(
        0,
        target.prayingCount + (optimisticHasPrayed ? 1 : -1),
      );

      setPrayers((prev) =>
        prev.map((item) =>
          item.id === prayerRequestId
            ? {
                ...item,
                hasPrayed: optimisticHasPrayed,
                prayingCount: optimisticCount,
              }
            : item,
        ),
      );

      try {
        lastLocalMutationAtRef.current = Date.now();
        const result = await repository.toggleAcknowledgment(prayerRequestId);
        lastLocalMutationAtRef.current = Date.now();
        setPrayers((prev) =>
          prev.map((item) =>
            item.id === prayerRequestId
              ? {
                  ...item,
                  hasPrayed: result.hasPrayed,
                  prayingCount: item.isMine ? result.prayingCount : 0,
                }
              : item,
          ),
        );
        setMyPrayers((prev) =>
          prev.map((item) =>
            item.id === prayerRequestId
              ? {
                  ...item,
                  hasPrayed: result.hasPrayed,
                  prayingCount: result.prayingCount,
                }
              : item,
          ),
        );
        if (result.hasPrayed) {
          toast.success('Thank you for praying.', {
            description:
              'Only the person who posted this will see your prayer support.',
          });
        } else {
          toast('Removed your prayer acknowledgment.');
        }
      } catch (err) {
        setPrayers(snapshot);
        toast.error(
          err instanceof Error
            ? err.message
            : 'Unable to update your prayer acknowledgment.',
        );
      } finally {
        inFlightActionsRef.current.delete(actionKey);
      }
    },
    [prayers, repository],
  );

  const toggleSave = useCallback(
    async (prayerRequestId: string): Promise<void> => {
      const actionKey = `save:${prayerRequestId}`;
      if (inFlightActionsRef.current.has(actionKey)) {
        return;
      }
      const snapshotPrayers = prayers;
      const snapshotSavedOrder = savedOrderIds;
      const target = prayers.find((item) => item.id === prayerRequestId);
      if (!target) {
        return;
      }

      inFlightActionsRef.current.add(actionKey);
      const optimisticSaved = !target.isSaved;
      setPrayers((prev) =>
        prev.map((item) =>
          item.id === prayerRequestId
            ? {
                ...item,
                isSaved: optimisticSaved,
                savedAt: optimisticSaved ? new Date().toISOString() : null,
              }
            : item,
        ),
      );
      setSavedOrderIds((prev) =>
        optimisticSaved
          ? [prayerRequestId, ...prev.filter((id) => id !== prayerRequestId)]
          : prev.filter((id) => id !== prayerRequestId),
      );

      try {
        lastLocalMutationAtRef.current = Date.now();
        const result = await repository.toggleSaved(prayerRequestId);
        lastLocalMutationAtRef.current = Date.now();
        setPrayers((prev) =>
          prev.map((item) =>
            item.id === prayerRequestId
              ? {
                  ...item,
                  isSaved: result.isSaved,
                  savedAt: result.savedAt,
                }
              : item,
          ),
        );
        if (result.isSaved) {
          toast.success('Saved to your personal prayer list.');
        } else {
          toast('Removed from your saved prayers.');
        }
      } catch (err) {
        setPrayers(snapshotPrayers);
        setSavedOrderIds(snapshotSavedOrder);
        toast.error(
          err instanceof Error
            ? err.message
            : 'Unable to update your saved prayers.',
        );
      } finally {
        inFlightActionsRef.current.delete(actionKey);
      }
    },
    [prayers, savedOrderIds, repository],
  );

  const selectEncouragement = useCallback(
    async (
      prayerRequestId: string,
      message: EncouragementMessage,
    ): Promise<void> => {
      const snapshot = prayers;
      const target = prayers.find((item) => item.id === prayerRequestId);
      if (!target) {
        return;
      }

      const nextMessage = target.myEncouragement === message ? null : message;
      const nextCounts = { ...target.encouragements };
      if (target.myEncouragement) {
        nextCounts[target.myEncouragement] = Math.max(
          0,
          (nextCounts[target.myEncouragement] ?? 1) - 1,
        );
      }
      if (nextMessage) {
        nextCounts[nextMessage] = (nextCounts[nextMessage] ?? 0) + 1;
      }
      const nextTotal = Math.max(
        0,
        target.totalEncouragements +
          (target.myEncouragement ? -1 : 0) +
          (nextMessage ? 1 : 0),
      );

      setPrayers((prev) =>
        prev.map((item) =>
          item.id === prayerRequestId
            ? {
                ...item,
                encouragements: nextCounts,
                totalEncouragements: nextTotal,
                myEncouragement: nextMessage,
              }
            : item,
        ),
      );

      try {
        lastLocalMutationAtRef.current = Date.now();
        const result = await repository.setEncouragement(
          prayerRequestId,
          nextMessage,
        );
        lastLocalMutationAtRef.current = Date.now();
        setPrayers((prev) =>
          prev.map((item) =>
            item.id === prayerRequestId
              ? {
                  ...item,
                  encouragements: result.encouragements,
                  totalEncouragements: result.totalEncouragements,
                  myEncouragement: result.myEncouragement,
                }
              : item,
          ),
        );
        if (result.myEncouragement) {
          toast.success('Sent your encouragement.', {
            description: result.myEncouragement,
          });
        } else {
          toast('Removed your encouragement.');
        }
      } catch (err) {
        setPrayers(snapshot);
        toast.error(
          err instanceof Error
            ? err.message
            : 'Unable to update your encouragement right now.',
        );
      }
    },
    [prayers, repository],
  );

  const reportPrayer = useCallback(
    async (input: CreateModerationReportInput): Promise<void> => {
      await repository.reportPrayer(input);
      setPrayers((prev) =>
        prev.map((item) =>
          item.id === input.prayerRequestId
            ? { ...item, hasReported: true }
            : item,
        ),
      );
      toast.success('Thank you. This request has been flagged for community review.');
    },
    [repository],
  );

  const savedPrayers = useMemo(() => {
    const map = new Map(prayers.map((item) => [item.id, item]));
    const ordered: PrayerRequestView[] = [];
    for (const id of savedOrderIds) {
      const found = map.get(id);
      if (found && found.isSaved) {
        ordered.push(found);
      }
    }
    return ordered;
  }, [prayers, savedOrderIds]);

  const myActivePrayers = useMemo(
    () => myPrayers.filter((item) => item.status === 'active'),
    [myPrayers],
  );

  const myAnsweredPrayers = useMemo(
    () =>
      myPrayers
        .filter((item) => item.status === 'answered')
        .sort((a, b) => {
          const aTime = new Date(a.answeredAt ?? a.updatedAt ?? a.createdAt).getTime();
          const bTime = new Date(b.answeredAt ?? b.updatedAt ?? b.createdAt).getTime();
          return bTime - aTime;
        }),
    [myPrayers],
  );

  const activeSlotCount = myActivePrayers.length;
  const hasReachedActiveLimit = activeSlotCount >= MAX_ACTIVE_PRAYERS_PER_DEVICE;
  const answeredSlotCount = myAnsweredPrayers.length;
  const hasReachedAnsweredLimit =
    answeredSlotCount >= MAX_ANSWERED_PRAYERS_PER_DEVICE;

  const getPrayerById = useCallback(
    (id: string) =>
      prayers.find((item) => item.id === id) ??
      answeredPrayers.find((item) => item.id === id) ??
      myPrayers.find((item) => item.id === id),
    [prayers, answeredPrayers, myPrayers],
  );

  const value = useMemo<PrayerContextValue>(
    () => ({
      prayers,
      answeredPrayers,
      savedPrayers,
      myPrayers,
      myActivePrayers,
      myAnsweredPrayers,
      activeSlotCount,
      maxActiveSlots: MAX_ACTIVE_PRAYERS_PER_DEVICE,
      hasReachedActiveLimit,
      answeredSlotCount,
      maxAnsweredSlots: MAX_ANSWERED_PRAYERS_PER_DEVICE,
      hasReachedAnsweredLimit,
      isLoading,
      liveStatus,
      error,
      isSubmitDialogOpen,
      submitInitialCategory,
      submitInitialContent,
      submitInitialAnonymous,
      prayerFocus,
      openSubmitDialog,
      closeSubmitDialog,
      openPrayerFocus,
      closePrayerFocus,
      refresh,
      submitPrayer,
      markAnswered,
      deletePrayer,
      togglePraying,
      toggleSave,
      selectEncouragement,
      reportPrayer,
      getPrayerById,
    }),
    [
      prayers,
      answeredPrayers,
      savedPrayers,
      myPrayers,
      myActivePrayers,
      myAnsweredPrayers,
      activeSlotCount,
      hasReachedActiveLimit,
      answeredSlotCount,
      hasReachedAnsweredLimit,
      isLoading,
      liveStatus,
      error,
      isSubmitDialogOpen,
      submitInitialCategory,
      submitInitialContent,
      submitInitialAnonymous,
      prayerFocus,
      openSubmitDialog,
      closeSubmitDialog,
      openPrayerFocus,
      closePrayerFocus,
      refresh,
      submitPrayer,
      markAnswered,
      deletePrayer,
      togglePraying,
      toggleSave,
      selectEncouragement,
      reportPrayer,
      getPrayerById,
    ],
  );

  return <PrayerContext.Provider value={value}>{children}</PrayerContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePrayers(): PrayerContextValue {
  const ctx = useContext(PrayerContext);
  if (!ctx) {
    throw new Error('usePrayers must be used within a PrayerProvider.');
  }
  return ctx;
}
