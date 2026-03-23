import { format, formatDistanceToNow, isAfter, subDays } from 'date-fns';
import { PRICE_SYMBOL } from './constants';

export function formatPrice(price: number | string): string {
  const n = typeof price === 'string' ? parseFloat(price) : price;
  if (isNaN(n)) return `${PRICE_SYMBOL} —`;
  return `${PRICE_SYMBOL} ${n.toFixed(2)}`;
}

export function formatPriceChange(pctChange: number | string): {
  text: string;
  isPositive: boolean;
} {
  const n = typeof pctChange === 'string' ? parseFloat(pctChange) : pctChange;
  if (isNaN(n)) return { text: '—', isPositive: false };
  const sign = n > 0 ? '+' : '';
  return {
    text: `${sign}${n.toFixed(1)}%`,
    isPositive: n <= 0, // price drop is "positive" for consumer
  };
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const sevenDaysAgo = subDays(new Date(), 7);
  if (isAfter(date, sevenDaysAgo)) {
    return formatDistanceToNow(date, { addSuffix: true });
  }
  return format(date, 'd MMM yyyy');
}

export function formatDateTime(dateStr: string): string {
  return format(new Date(dateStr), 'd MMM yyyy, h:mm a');
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-MY');
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 1) + '…';
}

export function getInitials(email: string): string {
  const parts = email.split('@')[0].split(/[._-]/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
