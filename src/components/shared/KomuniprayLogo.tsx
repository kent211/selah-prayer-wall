import komuniprayLogoUrl from '@/assets/komunipray-logo.svg';
import { cn } from '@/lib/utils';

interface KomuniprayLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Crisp vector Komunipray emblem — praying hands cradled by botanical leaves
 * beneath a glowing marigold-peach star, styled in the whimsical Komunipray palette.
 */
export function KomuniprayLogo({
  size = 36,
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
      className={cn(
        'shrink-0 select-none object-contain transition-transform duration-300 ease-out hover:scale-105',
        className,
      )}
    />
  );
}
