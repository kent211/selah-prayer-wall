import { lazy, Suspense, useState, type ReactNode } from 'react';
import sanctuaryBackdropUrl from '@/assets/komunipray-sanctuary.jpg';
import { WebGLErrorBoundary } from '@/features/sanctuary-3d/WebGLErrorBoundary';
import { cn } from '@/lib/utils';
import { HeroStageContext, useHeroStage } from './heroStageContext';

const SanctuaryHero3D = lazy(() =>
  import('@/features/sanctuary-3d/SanctuaryHero3D').then((module) => ({
    default: module.SanctuaryHero3D,
  })),
);

interface HeroStageProviderProps {
  children: ReactNode;
}

export function HeroStageProvider({ children }: HeroStageProviderProps) {
  const [heroHeight, setHeroHeight] = useState<number | null>(null);

  return (
    <HeroStageContext.Provider value={{ heroHeight, setHeroHeight }}>
      {children}
    </HeroStageContext.Provider>
  );
}

interface LivingSanctuaryBackgroundProps {
  isHome: boolean;
}

/**
 * Persistent living lakeside sanctuary background mounted once in AppShell:
 * - Instant 0ms LCP crisp static artwork underneath (also serves reduced-motion & non-WebGL devices)
 * - Lazy-loaded 60fps Three.js living shader animating trees, pines, clouds, lake ripples, wildflowers,
 *   sunbeams, and warm drifting light motes seamlessly without any loop seam
 * - Never unmounts or reloads when navigating across routes; pauses GPU rendering cleanly when off Home
 * - Balanced sunlit sky top veil & soft lower vignette keep all typography crisp and WCAG AAA readable
 */
export function LivingSanctuaryBackground({
  isHome,
}: LivingSanctuaryBackgroundProps) {
  const { heroHeight } = useHeroStage();
  const isTestEnv = import.meta.env.MODE === 'test';

  return (
    <div
      aria-hidden="true"
      style={
        isHome
          ? { height: heroHeight ? `${heroHeight}px` : undefined }
          : undefined
      }
      className={cn(
        'pointer-events-none overflow-hidden select-none',
        isHome
          ? 'absolute inset-x-0 top-0 z-0 min-h-[92svh] bg-[#9ECDF2] sm:min-h-[100svh]'
          : 'fixed inset-0 z-0 opacity-0',
      )}
    >
      {/* Instant 0ms LCP crisp 1672x941 artwork + reduced-motion / WebGL fallback */}
      <img
        src={sanctuaryBackdropUrl}
        alt=""
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 z-0 h-full w-full object-cover object-center"
      />

      {/* Persistent 60fps WebGL living nature shader (kept warm across route switches) */}
      {!isTestEnv ? (
        <WebGLErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SanctuaryHero3D isActive={isHome} />
          </Suspense>
        </WebGLErrorBoundary>
      ) : null}

      {/* Light, airy sky readability veil — preserves vibrant blue sky & sunlit trees while keeping obsidian copy razor-sharp */}
      <div className="absolute inset-x-0 top-0 z-[2] h-[44%] bg-gradient-to-b from-white/42 via-white/18 to-transparent" />
      <div
        className="absolute inset-x-0 top-0 z-[2] h-[46%]"
        style={{
          background:
            'radial-gradient(ellipse 68% 54% at 50% 24%, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.12) 58%, transparent 100%)',
        }}
      />
      <div className="absolute inset-x-0 bottom-0 z-[2] h-44 bg-gradient-to-t from-[#0D1713]/34 via-[#0D1713]/10 to-transparent" />
    </div>
  );
}
