import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';

const HomePage = lazy(() =>
  import('@/pages/HomePage').then((module) => ({
    default: module.HomePage,
  })),
);

const PrayerWallPage = lazy(() =>
  import('@/pages/PrayerWallPage').then((module) => ({
    default: module.PrayerWallPage,
  })),
);

const SavedPrayersPage = lazy(() =>
  import('@/pages/SavedPrayersPage').then((module) => ({
    default: module.SavedPrayersPage,
  })),
);

const MyPrayersPage = lazy(() =>
  import('@/pages/MyPrayersPage').then((module) => ({
    default: module.MyPrayersPage,
  })),
);

const PrayerDetailPage = lazy(() =>
  import('@/pages/PrayerDetailPage').then((module) => ({
    default: module.PrayerDetailPage,
  })),
);

const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-subtle" />
      <div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-surface-subtle" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [pathname]);

  return null;
}

export function AppRoutes() {
  return (
    <AppShell>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/wall" element={<PrayerWallPage />} />
          <Route path="/saved" element={<SavedPrayersPage />} />
          <Route path="/my-prayers" element={<MyPrayersPage />} />
          <Route path="/prayer/:id" element={<PrayerDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
