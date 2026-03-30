import { format, formatDistanceToNow, isAfter, subDays } from 'date-fns';
import { PRICE_SYMBOL, API_BASE_URL } from './constants';

export function resolveImageUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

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

export function calculateDistanceKm(
  origin: { latitude: number; longitude: number },
  destination: { latitude: number; longitude: number },
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLon = toRadians(destination.longitude - origin.longitude);
  const startLat = toRadians(origin.latitude);
  const endLat = toRadians(destination.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(startLat) * Math.cos(endLat) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c * 1.3; // road-distance approximation factor
}

export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm)) return 'Distance unavailable';
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m away`;
  }
  const decimals = distanceKm < 10 ? 1 : 0;
  return `${distanceKm.toFixed(decimals)} km away`;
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

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}
