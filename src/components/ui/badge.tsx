import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-primary-soft text-primary border border-primary/20',
        leaf: 'bg-leaf-soft text-leaf-foreground border border-leaf/25',
        sky: 'bg-sky-soft text-sky-foreground border border-sky/25',
        gold: 'bg-accent-soft text-accent-foreground border border-accent/30',
        secondary: 'bg-surface-subtle text-muted-foreground border border-border',
        outline: 'border border-border-strong text-muted-foreground bg-transparent',
        accent: 'bg-accent-soft text-accent-foreground border border-accent/30',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
