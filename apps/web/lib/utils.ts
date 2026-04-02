import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AuditLog } from '@/types';
import { API_BASE_URL } from '@/lib/constants';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return `RM ${price.toFixed(2)}`;
}

export function resolveImageUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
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
  return earthRadiusKm * c * 1.3;
}

export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm)) return 'Distance unavailable';
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m away`;
  return `${distanceKm.toFixed(1)} km away`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-MY');
}

/**
 * Convert snake_case identifiers (e.g. "delete_product") to human-readable labels ("Delete Product").
 */
export function formatLabel(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Try to extract a human-readable name from an audit log value object.
 * Looks for common name fields: name, categoryName, email, etc.
 */
export function extractNameFromValue(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  const obj = value as Record<string, unknown>;
  for (const key of [
    'name',
    'entityName',
    'categoryName',
    'email',
    'storeName',
    'supermarketName',
    'programName',
    'title',
    'retailerSku',
  ]) {
    if (typeof obj[key] === 'string' && obj[key]) return obj[key] as string;
  }
  return null;
}

/**
 * Generate a concise human-readable description for an audit log entry,
 * including entity name and, for approval reviews, the request outcome.
 */
export function describeAuditLog(log: AuditLog): string {
  const { entityType, newValue, oldValue } = log;

  // Approval requests: pull context from the stored approval object
  if (entityType === 'approval_request') {
    const appr = (newValue ?? oldValue) as Record<string, unknown> | null | undefined;
    if (appr && typeof appr === 'object') {
      const reqType = typeof appr.requestType === 'string' ? appr.requestType : undefined;
      const reqEntityType = typeof appr.entityType === 'string' ? appr.entityType : undefined;
      const payload =
        appr.payload && typeof appr.payload === 'object'
          ? (appr.payload as Record<string, unknown>)
          : null;
      const entityName =
        payload && typeof payload.entityName === 'string' ? payload.entityName : undefined;
      const status = typeof appr.status === 'string' ? appr.status : undefined;

      const parts: string[] = [];
      if (status) parts.push(formatLabel(status));
      const subject = reqType
        ? formatLabel(reqType)
        : reqEntityType
          ? formatLabel(reqEntityType)
          : 'Approval';
      parts.push(subject);
      if (entityName) parts.push(`"${entityName}"`);
      return parts.join(' — ');
    }
    return 'Approval Request';
  }

  // Every other entity: entity type label + resolved name
  const name = extractNameFromValue(newValue) ?? extractNameFromValue(oldValue);
  const entityLabel = formatLabel(entityType);
  return name ? `${entityLabel}: ${name}` : entityLabel;
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}
