import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppErrorBoundary } from '@/components/shared/AppErrorBoundary';
import { PrayerProvider } from '@/hooks/usePrayers';
import { AppRoutes } from '@/routes/AppRoutes';
import type { PrayerRepository } from '@/services/prayerRepository';

interface AppProps {
  repository?: PrayerRepository;
}

export function App({ repository }: AppProps) {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PrayerProvider repository={repository}>
          <AppErrorBoundary>
            <AppRoutes />
          </AppErrorBoundary>
        </PrayerProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
