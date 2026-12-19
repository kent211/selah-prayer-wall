import churchLogoUrl from '@/assets/church-logo.png';
import { cn } from '@/lib/utils';

interface ChurchLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Transparent-background church globe-and-cross emblem.
 * Explicit width/height prevent layout shift while keeping edges crisp.
 */
export function ChurchLogo({
  size = 36,
  className,
  alt = 'Our church logo',
}: ChurchLogoProps) {
  return (
    <img
      src={churchLogoUrl}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      className={cn('shrink-0 select-none object-contain', className)}
    />
  );
}
