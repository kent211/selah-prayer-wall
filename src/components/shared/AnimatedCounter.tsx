import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

interface AnimatedCounterProps {
  value: number;
  className?: string;
}

/**
 * Subtle vertical digit transition for prayer acknowledgment counts.
 */
export function AnimatedCounter({ value, className }: AnimatedCounterProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <span className={cn('tabular-nums', className)}>{value}</span>;
  }

  return (
    <span
      className={cn(
        'relative inline-flex h-[1.2em] overflow-hidden align-middle tabular-nums',
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -8, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block leading-[1.2em]"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
