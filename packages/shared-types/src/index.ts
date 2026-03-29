// ─────────────────────────────────────────────────────────────────────────────
// @valuetrack/shared-types
//
// Shared enums and interfaces consumed by API, worker, and frontend packages.
// This package is the single source of truth for domain constants so that
// enum values stay consistent across the monorepo without duplication.
// ─────────────────────────────────────────────────────────────────────────────
// ─── User ───────────────────────────────────────────────────────────────────

export enum UserRole {
  CONSUMER = 'consumer',
  STAFF = 'staff',
  MANAGER = 'manager',
  ADMIN = 'admin',
}

// ─── Jobs ───────────────────────────────────────────────────────────────────//
// BullMQ job lifecycle enums. Used by both the API (to create jobs) and
// the worker (to update status). QueueName values must match the queue
// registrations in constants.ts.
export enum JobStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  STOPPED = 'stopped',
}

export enum JobType {
  INGESTION = 'ingestion',
  SEED = 'seed',
  FORECAST = 'forecast',
  ALERT = 'alert',
  IMPORT = 'import',
}

export enum TriggerType {
  SCHEDULED = 'scheduled',
  MANUAL = 'manual',
  EVENT = 'event',
}

export enum QueueName {
  IMPORT = 'import',
  INGESTION = 'ingestion',
  ALERT = 'alert',
  FORECAST = 'forecast',
}

// ─── Imports ────────────────────────────────────────────────────────────────

export enum ImportStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum OpenDosmFileType {
  PRICECATCHER = 'pricecatcher',
  LOOKUP_ITEM = 'lookup_item',
}

// ─── Alerts ─────────────────────────────────────────────────────────────────

export enum AlertDirection {
  ABOVE = 'above',
  BELOW = 'below',
}

export enum AlertEventStatus {
  SENT = 'sent',
  FAILED = 'failed',
  SUPPRESSED = 'suppressed',
}

// ─── Cart ───────────────────────────────────────────────────────────────────

export enum CartStatus {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

// ─── Spending ───────────────────────────────────────────────────────────────

export enum TransactionSource {
  MANUAL = 'manual',
  AUTOMATED = 'automated',
  RECEIPT_SCAN = 'receipt_scan',
}

// ─── Aid ────────────────────────────────────────────────────────────────────

export enum AidSource {
  MANUAL = 'manual',
  AUTOMATED = 'automated',
}

// ─── Dietary Tags ───────────────────────────────────────────────────────────

export enum DietaryTag {
  VEGETARIAN = 'vegetarian',
  PESCATARIAN = 'pescatarian',
  NO_PORK = 'no_pork',
  NO_BEEF = 'no_beef',
  HALAL = 'halal',
}

// ─── SARA Recommendation ────────────────────────────────────────────────────

export enum CookingStyle {
  QUICK_MEALS = 'quick_meals',
  RAW_INGREDIENTS = 'raw_ingredients',
  LIGHT_MEALS = 'light_meals',
  MIXED = 'mixed',
}

export enum RecommendationPriority {
  CHEAPEST = 'cheapest',
  BEST_VALUE = 'best_value',
  MY_HABITS = 'my_habits',
}

// ─── Pricing ────────────────────────────────────────────────────────────────

export enum PriceSource {
  SCRAPE = 'scrape',
  OPENDOSM = 'opendosm',
  MANUAL = 'manual',
}

// ─── Device Tokens ──────────────────────────────────────────────────────────

export enum Platform {
  IOS = 'ios',
  ANDROID = 'android',
  WEB = 'web',
}

export enum AppEnv {
  PRODUCTION = 'production',
  DEVELOPMENT = 'development',
}

// ─── OpenDOSM Mapping ───────────────────────────────────────────────────────

export enum MappingStatus {
  APPROVED = 'approved',
  PENDING_REVIEW = 'pending_review',
  REJECTED = 'rejected',
}

// ─── Ingestion (discovered product review pipeline) ─────────────────────────

export enum DiscoveredProductStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  DISMISSED = 'dismissed',
}

// ─── Search ─────────────────────────────────────────────────────────────────

export enum SearchSortBy {
  RELEVANCE = 'relevance',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  NAME_ASC = 'name_asc',
  NAME_DESC = 'name_desc',
}

// ─── Common Response Types (API envelope shapes) ────────────────────────────
//
// Standardized API response envelopes used by the TransformInterceptor.
// Frontend clients can rely on these shapes for type-safe response handling.

export interface ApiResponse<T> {
  data: T;
  meta: {
    timestamp: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    timestamp: string;
  };
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error: string;
  timestamp: string;
  path: string;
}

// ─── Health (system status check shapes) ───────────────────────────────────
//
// Response shapes for GET /health. Includes DB/Redis connectivity,
// BullMQ queue depths, and uptime for operational monitoring.

export interface QueueHealthStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  db: boolean;
  redis: boolean;
  uptime: number;
  queues?: QueueHealthStats[];
}
