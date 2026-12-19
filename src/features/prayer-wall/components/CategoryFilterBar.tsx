import { PRAYER_CATEGORIES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { PrayerFilterCategory, PrayerRequestView } from '@/types/prayer';

interface CategoryFilterBarProps {
  selectedCategory: PrayerFilterCategory;
  onSelectCategory: (category: PrayerFilterCategory) => void;
  prayers: PrayerRequestView[];
}

export function CategoryFilterBar({
  selectedCategory,
  onSelectCategory,
  prayers,
}: CategoryFilterBarProps) {
  const counts = new Map<string, number>();
  for (const prayer of prayers) {
    counts.set(prayer.category, (counts.get(prayer.category) ?? 0) + 1);
  }

  const options: { value: PrayerFilterCategory; label: string; count: number }[] = [
    { value: 'All', label: 'All Requests', count: prayers.length },
    ...PRAYER_CATEGORIES.map((category) => ({
      value: category,
      label: category,
      count: counts.get(category) ?? 0,
    })),
  ];

  return (
    <div
      role="group"
      aria-label="Filter prayer requests by category"
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
    >
      {options.map((option) => {
        const isActive = selectedCategory === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectCategory(option.value)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer',
              isActive
                ? 'border-primary bg-primary text-primary-foreground shadow-[var(--shadow-subtle)]'
                : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:bg-surface-subtle hover:text-foreground',
            )}
          >
            <span>{option.label}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums',
                isActive
                  ? 'bg-white/20 text-primary-foreground'
                  : 'bg-surface-subtle text-muted-foreground',
              )}
            >
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
