// ─── API Response Envelopes ─────────────────────────────────────────────────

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

// ─── Auth ───────────────────────────────────────────────────────────────────

export interface AuthUser {
  userId: string;
  email: string;
  role: 'consumer' | 'admin';
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

// ─── Products ───────────────────────────────────────────────────────────────

export interface Product {
  productId: string;
  name: string;
  categoryId: string | null;
  brand: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  barcode: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Categories ─────────────────────────────────────────────────────────────

export interface Category {
  categoryId: string;
  categoryName: string;
  parentName: string | null;
}

// ─── Supermarkets ───────────────────────────────────────────────────────────

export interface Supermarket {
  supermarketId: string;
  name: string;
  websiteUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Stores ─────────────────────────────────────────────────────────────────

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

// ─── Product Listings ───────────────────────────────────────────────────────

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

// ─── Current Prices ─────────────────────────────────────────────────────────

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

// ─── Price History ──────────────────────────────────────────────────────────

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

// ─── Price Predictions ──────────────────────────────────────────────────────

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

// ─── Search ─────────────────────────────────────────────────────────────────

export interface SearchResult {
  productId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  cheapestPrice: number | null;
  cheapestRetailer: string | null;
  retailerCount: number;
  isAidEligible: boolean;
  isActive: boolean;
}

// ─── Cart ───────────────────────────────────────────────────────────────────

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

// ─── Availability Check ─────────────────────────────────────────────────────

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

// ─── Alerts ─────────────────────────────────────────────────────────────────

export interface AlertRule {
  alertRuleId: string;
  userId: string;
  productId: string;
  targetPrice: string;
  direction: 'above' | 'below';
  cooldownMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  product?: Product;
}

export interface AlertEvent {
  alertEventId: string;
  alertRuleId: string;
  observedPrice: string;
  triggeredAt: string;
  status: 'sent' | 'failed' | 'suppressed';
  errorCode: string | null;
  payloadRef: string | null;
}

export interface CreateAlertRuleInput {
  productId: string;
  targetPrice: number;
  direction: 'above' | 'below';
  cooldownMinutes?: number;
}

// ─── Spending ───────────────────────────────────────────────────────────────

export interface SpendingTransaction {
  spendingTransactionId: string;
  userId: string;
  storeId: string | null;
  occurredAt: string;
  totalAmount: string;
  currency: string;
  source: 'manual' | 'automated' | 'receipt_scan';
  createdAt: string;
  items?: SpendingItem[];
}

export interface SpendingItem {
  spendingItemId: string;
  spendingTransactionId: string;
  productId: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  product?: {
    name: string;
    imageUrl: string | null;
    categoryName: string | null;
    isAidEligible: boolean;
  };
}

export interface CreateSpendingInput {
  storeId?: string;
  occurredAt: string;
  totalAmount: number;
  currency?: string;
  source?: 'manual' | 'automated';
  items: CreateSpendingItemInput[];
}

export interface CreateSpendingItemInput {
  productId?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface UpdateSpendingInput {
  storeId?: string;
  occurredAt?: string;
  totalAmount?: number;
  currency?: string;
  source?: SpendingTransaction['source'];
  items?: CreateSpendingItemInput[];
}

export interface MonthlyAnalytics {
  month: string;
  total: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  total: number;
  itemCount: number;
  percentage: number;
}

export interface StoreBreakdown {
  storeId: string;
  storeName: string;
  supermarketName: string;
  total: number;
  transactionCount: number;
  percentage: number;
}

export interface SpendingTrend {
  period: string;
  total: number;
  transactionCount: number;
  averagePerTransaction: number;
}

// ─── Aid Programs ───────────────────────────────────────────────────────────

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
  eligible: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  source: string | null;
  updatedAt: string;
  product?: Product;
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
  supermarket?: Supermarket;
}

// ─── Recommendations ────────────────────────────────────────────────────────

export enum RecommendationType {
  CHEAPER_STORE = 'CHEAPER_STORE',
  PRICE_DROP_TIMING = 'PRICE_DROP_TIMING',
  BUDGET_INSIGHT = 'BUDGET_INSIGHT',
  CHEAPER_ALTERNATIVE = 'CHEAPER_ALTERNATIVE',
  AID_NUDGE = 'AID_NUDGE',
  OPTIMAL_CART_STORE = 'OPTIMAL_CART_STORE',
}

export interface Recommendation {
  type: RecommendationType;
  title: string;
  description: string;
  impactAmount: number;
  priority: number;
  metadata: {
    productId?: string;
    productName?: string;
    storeId?: string;
    storeName?: string;
    supermarketId?: string;
    supermarketName?: string;
    categoryId?: string;
    categoryName?: string;
    cartId?: string;
    currentPrice?: number;
    suggestedPrice?: number;
    pctChange?: number;
    targetDate?: string;
    reason?: string;
    popularityCount?: number;
    unitSize?: string;
  };
}

export interface RecommendationsResponse {
  recommendations: Recommendation[];
  generatedAt: string;
}

// ─── SARA Basket Recommendations ────────────────────────────────────────────

export type DietaryTag = 'vegetarian' | 'pescatarian' | 'no_pork' | 'no_beef' | 'halal';

export type CookingStyle = 'quick_meals' | 'raw_ingredients' | 'light_meals' | 'mixed';

export type RecommendationPriority = 'cheapest' | 'best_value' | 'my_habits';

export interface SaraBasketProduct {
  productId: string;
  name: string;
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

// ─── Notifications ──────────────────────────────────────────────────────────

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
