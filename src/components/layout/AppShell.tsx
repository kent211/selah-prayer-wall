import { lazy, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Toaster } from 'sonner';
import {
  HeroStageProvider,
  LivingSanctuaryBackground,
} from '@/components/shared/LivingSanctuaryBackground';
import { usePrayers } from '@/hooks/usePrayers';
import { activeStorageMode } from '@/services';
import { cn } from '@/lib/utils';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

const SubmitPrayerDialog = lazy(() =>
  import('@/features/prayer-request/components/SubmitPrayerDialog').then((module) => ({
    default: module.SubmitPrayerDialog,
  })),
);

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { isSubmitDialogOpen } = usePrayers();
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <HeroStageProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#0F1113] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>

        <Navbar />

        {activeStorageMode === 'localStorage' &&
        import.meta.env.MODE !== 'test' ? (
          <div
            role="status"
            className={cn(
              'border-b border-accent/35 bg-accent-soft px-4 py-2 text-center text-xs font-medium text-accent-foreground',
              isHome ? 'relative z-30 mt-16' : 'mt-16',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Local preview mode: prayers are only saved on this device. Add{' '}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">
                  VITE_SUPABASE_URL
                </code>{' '}
                and{' '}
                <code className="rounded bg-white/80 px-1 py-0.5 text-[11px]">
                  VITE_SUPABASE_PUBLISHABLE_KEY
                </code>{' '}
                in Vercel and redeploy so all devices share Komunipray live.
              </span>
            </span>
          </div>
        ) : null}

        <main
          id="main-content"
          className={cn(
            'relative flex-1',
            !isHome &&
              !(
                activeStorageMode === 'localStorage' &&
                import.meta.env.MODE !== 'test'
              ) &&
              'pt-16',
          )}
        >
          {/* Persistent 60fps living lakeside sanctuary — stays mounted across routes without reloading */}
          <LivingSanctuaryBackground isHome={isHome} />

          <div
            className={cn(
              'relative z-10',
              !isHome && 'min-h-full bg-background',
            )}
          >
            {children}
          </div>
        </main>

        <Footer />

        {isSubmitDialogOpen ? (
          <Suspense fallback={null}>
            <SubmitPrayerDialog />
          </Suspense>
        ) : null}

        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#FFFFFF',
              color: '#0F1113',
              border: '1px solid #E2E9EF',
              fontFamily: "'DM Sans', system-ui, sans-serif",
              fontSize: '0.875rem',
            },
          }}
        />
      </div>
    </HeroStageProvider>
  );
}
