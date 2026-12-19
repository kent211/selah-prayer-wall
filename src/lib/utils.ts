import { clsx, type ClassValue } from 'clsx';
import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatRelativeDate(isoDate: string): string {
  const date = parseISO(isoDate);
  if (!isValid(date)) {
    return 'Recently';
  }
  return formatDistanceToNow(date, { addSuffix: true });
}

export function formatFullDate(isoDate: string): string {
  const date = parseISO(isoDate);
  if (!isValid(date)) {
    return 'Unknown date';
  }
  return format(date, "MMMM d, yyyy 'at' h:mm a");
}

export function formatPrayingLabel(count: number): string {
  return count === 1 ? '1 praying' : `${count} praying`;
}
