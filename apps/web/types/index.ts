// Frontend API response types matching the backend DTOs

export interface ApiResponse<T> {
  data: T;
  meta: {
    timestamp: string;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedParams {
  page?: number;
  limit?: number;
}

// --- Products ---

export interface Product {
  productId: string;
  name: string;
  categoryId: string | null;
  brand: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  barcode: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  categoryId?: string;
  brand?: string;
  unitLabel?: string;
  unitSize?: string;
}

export interface UpdateProductInput {
  name?: string;
  categoryId?: string;
  brand?: string;
  unitLabel?: string;
  unitSize?: string;
  isActive?: boolean;
  barcode?: string;
}

// --- Categories ---

export interface Category {
  categoryId: string;
  categoryName: string;
  parentName: string | null;
}

export interface CreateCategoryInput {
  categoryName: string;
  parentName?: string;
}

export interface UpdateCategoryInput {
  categoryName?: string;
  parentName?: string;
}

// --- Supermarkets ---

export interface Supermarket {
  supermarketId: string;
  name: string;
  websiteUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupermarketInput {
  name: string;
  websiteUrl?: string;
}

export interface UpdateSupermarketInput {
  name?: string;
  websiteUrl?: string;
  isActive?: boolean;
}

// --- Stores ---

export interface Store {
  storeId: string;
  supermarketId: string;
  name: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  openingHours: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStoreInput {
  supermarketId: string;
  name: string;
  address?: string;
  lat?: number;
  lon?: number;
  openingHours?: string;
}

export interface UpdateStoreInput {
  name?: string;
  address?: string;
  lat?: number;
  lon?: number;
  openingHours?: string;
  isActive?: boolean;
}

// --- Product Listings ---

export interface ProductListing {
  productListingId: string;
  productId: string;
  supermarketId: string;
  retailerSku: string | null;
  sourceUrl: string | null;
  packSize: string | null;
  packUnit: string | null;
  barcode: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductListingInput {
  productId: string;
  supermarketId: string;
  retailerSku?: string;
  sourceUrl?: string;
  packSize?: string;
  packUnit?: string;
  barcode?: string;
}

export interface UpdateProductListingInput {
  retailerSku?: string;
  sourceUrl?: string;
  packSize?: string;
  packUnit?: string;
  isActive?: boolean;
  barcode?: string;
}

// --- Current Prices ---

export interface CurrentPrice {
  currentPriceId: string;
  productListingId: string;
  productName: string | null;
  supermarketName: string | null;
  price: string;
  unitPrice: string | null;
  unitPriceUnit: string | null;
  currency: string;
  observedAt: string;
  updatedAt: string;
}

export interface CreateCurrentPriceInput {
  productListingId: string;
  price: number;
  unitPrice?: number;
  unitPriceUnit?: string;
  currency?: string;
  observedAt: string;
}

export interface UpdateCurrentPriceInput {
  price?: number;
  unitPrice?: number;
  unitPriceUnit?: string;
  observedAt?: string;
}

// --- Price History ---

export interface PriceHistory {
  priceHistoryId: string;
  productListingId: string;
  price: string;
  unitPrice: string | null;
  unitPriceUnit: string | null;
  currency: string;
  observedAt: string;
  source: string;
  sourceBatchId: string | null;
}

// --- Price Predictions ---

export interface PricePrediction {
  pricePredictionId: string;
  productId: string;
  horizonDays: number;
  predictedAt: string;
  targetDate: string;
  yhat: string;
  yhatLower: string | null;
  yhatUpper: string | null;
  modelName: string;
  modelVersion: string;
  datasetVersion: string | null;
  basePrice: string;
  pctChange: string;
  pctChangeLower: string | null;
  pctChangeUpper: string | null;
}

// --- Imports ---

export interface OpendosmImport {
  opendosmImportId: string;
  jobRunId: string | null;
  userId: string;
  filePath: string;
  fileName: string;
  datasetVersion: string | null;
  status: string;
  rowsRead: number | null;
  rowsLoaded: number | null;
  rowsRejected: number | null;
  uploadedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  errorSummary: string | null;
  createdAt: string;
}

// --- OpenDOSM Mappings ---

export interface OpendosmMapping {
  mappingId: string;
  itemCode: string;
  productId: string | null;
  confidence: number | null;
  status: string;
  translatedName: string | null;
  priceDeviationPct: number | null;
  adminNotes: string | null;
  mappedBy: string | null;
  createdAt: string;
  updatedAt?: string;
  itemName: string | null;
  productName: string | null;
}

// --- Discovered Products ---

export interface DiscoveredProduct {
  discoveredProductId: string;
  supermarketId: string;
  retailerSku: string;
  name: string;
  brand: string | null;
  price: string | null;
  sourceUrl: string | null;
  categoryHint: string | null;
  imageUrl: string | null;
  status: string;
  matchCandidateProductId: string | null;
  matchCandidateName: string | null;
  matchCandidateBrand: string | null;
  discoveredAt: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// --- Jobs ---

export interface JobRun {
  jobRunId: string;
  userId: string | null;
  bullmqJobId: string | null;
  jobName: string;
  jobType: string;
  triggerType: string;
  queueName: string;
  attemptNumber: number;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  errorSummary: string | null;
  errorStack: string | null;
  createdAt: string;
}

export interface JobLog {
  logId: string;
  jobRunId: string;
  timestamp: string;
  level: string;
  message: string;
}

// --- Queues ---

export interface QueueHealth {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

// --- Aid Programs ---

export interface AidProgram {
  aidProgramId: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface AidProductEligibility {
  aidProductEligibilityId: string;
  aidProgramId: string;
  productId: string;
  productName: string;
  eligible: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  source: string | null;
  updatedAt: string;
}

export interface AidSupermarketEligibility {
  aidSupermarketEligibilityId: string;
  aidProgramId: string;
  supermarketId: string;
  eligible: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  source: string | null;
  updatedAt: string;
}

export interface CreateAidProgramInput {
  name: string;
  description?: string;
}

export interface UpdateAidProgramInput {
  name?: string;
  description?: string;
}

// --- Users ---

export interface User {
  userId: string;
  email: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

// --- Health ---

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  db: boolean;
  redis: boolean;
  uptime: number;
  queues?: QueueHealth[];
}

// --- Ingestion ---

export interface IngestionAdapter {
  name: string;
  supermarketId: string;
}
