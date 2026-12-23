import komuniprayLogoUrl from '@/assets/komunipray-logo.png';
import { cn } from '@/lib/utils';

interface KomuniprayLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * All-orange transparent Komunipray emblem rendered across navigation,
 * footer, and Pause & Pray focus mode.
 */
export function KomuniprayLogo({
  size = 34,
  className,
  alt = 'Komunipray emblem',
}: KomuniprayLogoProps) {
  return (
    <img
      src={komuniprayLogoUrl}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      className={cn('shrink-0 select-none object-contain', className)}
    />
  );
}
