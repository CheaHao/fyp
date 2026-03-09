// ─── User ───────────────────────────────────────────────────────────────────

export enum UserRole {
  CONSUMER = 'consumer',
  ADMIN = 'admin',
}

// ─── Jobs ───────────────────────────────────────────────────────────────────

export enum JobStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum JobType {
  INGESTION = 'ingestion',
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

// ─── Ingestion ──────────────────────────────────────────────────────────────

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

// ─── Common Response Types ──────────────────────────────────────────────────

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

// ─── Health ─────────────────────────────────────────────────────────────────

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
