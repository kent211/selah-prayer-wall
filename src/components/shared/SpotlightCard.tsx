import { useCallback, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}

/**
 * Glassmorphic Bento card with a smooth mouse-tracking radial spotlight hover.
 * Updates CSS custom properties directly on the DOM node so mouse movement
 * never triggers React re-renders.
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor = 'rgb(43 158 151 / 0.13)',
}: SpotlightCardProps) {
  const handleMouseMove = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    event.currentTarget.style.setProperty('--spot-x', `${x}px`);
    event.currentTarget.style.setProperty('--spot-y', `${y}px`);
  }, []);

  return (
    <div
      onMouseMove={handleMouseMove}
      style={{ '--spot-color': spotlightColor } as CSSProperties}
      className={cn(
        'spotlight-surface bento-glass rounded-2xl transition-[border-color,box-shadow,transform] duration-200 hover:border-primary/25 hover:shadow-[var(--shadow-card-hover)]',
        className,
      )}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
