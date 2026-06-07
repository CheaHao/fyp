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
  imageUrl: string | null;
  dietaryTags: DietaryTag[];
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
  dietaryTags?: DietaryTag[];
}

export interface UpdateProductInput {
  name?: string;
  categoryId?: string;
  brand?: string;
  unitLabel?: string;
  unitSize?: string;
  isActive?: boolean;
  barcode?: string;
  dietaryTags?: DietaryTag[];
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

export interface DailyPriceHistory {
  date: string;
  price: string;
  currency: string;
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
  rowsSkipped: number | null;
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
  balance?: string | number | null;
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

// --- User Preferences ---

export interface UserPreference {
  userPreferenceId: string;
  userId: string;
  searchRadiusKm: string;
  dietaryPreferences: string[] | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  createdAt: string;
  updatedAt: string;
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

// --- Shopping Carts ---

export interface Cart {
  cartId: string;
  userId: string;
  name: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  cartItemId: string;
  cartId: string;
  productId: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
  product?: Product;
}

export interface CartDetail extends Cart {
  items: CartItem[];
}

export interface ComparisonStore {
  supermarketId: string;
  supermarketName: string;
  nearestStoreId: string;
  storeName: string;
  distanceKm: number;
}

export interface ComparisonAssignment {
  productId: string;
  productName: string;
  brand: string | null;
  assignedSupermarketId: string;
  assignedSupermarketName: string;
  price: string;
  unitPrice: string | null;
  quantity: number;
  lineTotal: number;
}

export interface ComparisonOption {
  label: 'cheapest' | 'nearest' | 'fewest_stops';
  tags: ('cheapest' | 'nearest' | 'fewest_stops')[];
  stores: ComparisonStore[];
  assignments: ComparisonAssignment[];
  totalCost: number;
  maxDistanceKm: number;
  totalDistanceKm: number;
  storeCount: number;
  extraCostVsCheapest: number | null;
  extraDistanceKm: number | null;
  extraStopsVsFewest: number | null;
}

export interface CartComparisonResponse {
  cartId: string;
  cartName: string;
  cheapest: ComparisonOption | null;
  nearest: ComparisonOption | null;
  fewestStops: ComparisonOption | null;
}

export interface CreateCartInput {
  name?: string;
}

export interface UpdateCartInput {
  name?: string;
  status?: string;
}

export interface AddCartItemInput {
  productId: string;
  quantity?: number;
}

export interface UpdateCartItemInput {
  quantity: number;
}

export interface AvailableItem {
  productId: string;
  productName: string;
  brand: string | null;
  quantity: number;
}

export interface UnavailableItem {
  productId: string;
  productName: string;
  brand: string | null;
  quantity: number;
  cartItemId: string;
}

export interface AvailabilityResponse {
  cartId: string;
  radiusKm: number;
  availableCount: number;
  unavailableCount: number;
  available: AvailableItem[];
  unavailable: UnavailableItem[];
}

// --- Spending ---

export interface SpendingItem {
  spendingItemId: string;
  spendingTransactionId: string;
  productId: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  product: {
    name: string;
    imageUrl: string | null;
    categoryName: string | null;
    isAidEligible: boolean;
  } | null;
}

export interface SpendingTransaction {
  spendingTransactionId: string;
  userId: string;
  storeId: string | null;
  occurredAt: string;
  totalAmount: number;
  currency: string;
  source: string;
  items: SpendingItem[];
  createdAt: string;
}

export interface CreateSpendingInput {
  storeId?: string;
  occurredAt: string;
  totalAmount: number;
  currency?: string;
  source: string;
  items: { productId?: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

export interface UpdateSpendingInput {
  storeId?: string;
  occurredAt?: string;
  totalAmount?: number;
  source?: string;
  items?: { productId?: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

export interface MonthlyAnalytics {
  month: string;
  totalAmount: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  categoryId: string | null;
  categoryName: string;
  totalAmount: number;
  itemCount: number;
  percentage: number;
}

export interface StoreBreakdown {
  storeId: string | null;
  storeName: string;
  supermarketName: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

export interface SpendingTrend {
  period: string;
  totalAmount: number;
  transactionCount: number;
  averagePerTransaction: number;
}

export interface Recommendation {
  type: string;
  title: string;
  description: string;
  impactAmount: number | null;
  priority: number;
  metadata: Record<string, unknown>;
}

// --- Price Alerts ---

export interface AlertRule {
  alertRuleId: string;
  userId: string;
  productId: string;
  productName?: string | null;
  product?: Product;
  targetPrice: number;
  direction: 'above' | 'below';
  isActive: boolean;
  cooldownMinutes: number;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlertEvent {
  alertEventId: string;
  alertRuleId: string;
  observedPrice: number;
  triggeredAt: string;
  status: string;
  errorCode?: string | null;
  payloadRef?: string | null;
}

export interface CreateAlertRuleInput {
  productId: string;
  targetPrice: number;
  direction: 'above' | 'below';
  cooldownMinutes?: number;
}

export interface UpdateAlertRuleInput {
  targetPrice?: number;
  direction?: 'above' | 'below';
  isActive?: boolean;
  cooldownMinutes?: number;
}

// --- SARA Recommendations ---

export type DietaryTag = 'vegetarian' | 'pescatarian' | 'no_pork' | 'no_beef' | 'halal';

export type RecommendationPriority = 'cheapest' | 'best_value' | 'my_habits';

export interface SaraBasketProduct {
  productId: string;
  name: string;
  productName?: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  price: number;
  supermarketName: string;
  priceTrend: {
    direction: 'up' | 'down' | 'stable';
    pctChange: number;
  } | null;
  score: number;
  reasons: string[];
}

export interface SaraBasketFilters {
  budget: number;
  supermarketId: string;
  dietaryTags: DietaryTag[];
  priority: RecommendationPriority;
  categoryIds?: string[];
}

export interface SaraBasketResponse {
  products: SaraBasketProduct[];
  totalCost: number;
  remainingBudget: number;
  budget: number;
  supermarkets: { supermarketId: string; name: string }[];
}

// --- Search ---

export interface SearchProductResult {
  productId: string;
  name: string;
  brand: string | null;
  categoryId: string | null;
  categoryName: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  imageUrl: string | null;
  cheapestPrice: number | null;
  cheapestRetailer: string | null;
  retailerCount: number;
  isAidEligible: boolean;
  isActive: boolean;
}

export interface SearchProductsParams {
  q?: string;
  categoryId?: string;
  supermarketId?: string;
  aidProgramId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  limit?: number;
}

// --- Approval Requests ---

export interface ApprovalRequest {
  requestId: string;
  requestType: string;
  status: string;
  requestedBy: string;
  reviewedBy: string | null;
  entityType: string;
  entityId: string | null;
  payload: unknown;
  reviewNote: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  requesterEmail?: string;
  reviewerEmail?: string;
}

export interface ReviewApprovalInput {
  status: 'approved' | 'rejected';
  reviewNote?: string;
}

// --- Audit Logs ---

export interface AuditLog {
  auditLogId: string;
  userId: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValue: unknown;
  newValue: unknown;
  metadata: unknown;
  createdAt: string;
}

export interface AuditLogFilters {
  action?: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

// --- Notifications ---

export interface Notification {
  notificationId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
