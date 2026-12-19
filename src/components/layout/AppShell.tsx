import { lazy, Suspense, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Toaster } from 'sonner';
import { usePrayers } from '@/hooks/usePrayers';
import { activeStorageMode } from '@/services';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

const SubmitPrayerDialog = lazy(() =>
  import('@/features/prayer-request/components/SubmitPrayerDialog').then((module) => ({
    default: module.SubmitPrayerDialog,
  })),
);

const PrayerFocusModal = lazy(() =>
  import('@/features/prayer-focus/components/PrayerFocusModal').then((module) => ({
    default: module.PrayerFocusModal,
  })),
);

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { isSubmitDialogOpen, prayerFocus } = usePrayers();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar />

      {activeStorageMode === 'localStorage' &&
      import.meta.env.MODE !== 'test' ? (
        <div
          role="status"
          className="border-b border-accent/40 bg-accent-soft px-4 py-2 text-center text-xs font-medium text-accent-foreground"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Local preview mode: prayers are only saved on this device. Add{' '}
              <code className="rounded bg-background/70 px-1 py-0.5 text-[11px]">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="rounded bg-background/70 px-1 py-0.5 text-[11px]">
                VITE_SUPABASE_PUBLISHABLE_KEY
              </code>{' '}
              in Vercel and redeploy so all devices share the live Prayer Wall.
            </span>
          </span>
        </div>
      ) : null}

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <Footer />

      {isSubmitDialogOpen ? (
        <Suspense fallback={null}>
          <SubmitPrayerDialog />
        </Suspense>
      ) : null}

      {prayerFocus.open ? (
        <Suspense fallback={null}>
          <PrayerFocusModal />
        </Suspense>
      ) : null}

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#FFFFFF',
            color: '#141C1E',
            border: '1px solid #DFEAE7',
            fontFamily: "'DM Sans', system-ui, sans-serif",
            fontSize: '0.875rem',
          },
        }}
      />
    </div>
  );
}
