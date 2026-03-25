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
  impactAmount: number; // RM saved or % change
  priority: number; // 0–100, higher = more important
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
  };
}

export interface RecommendationsResult {
  recommendations: Recommendation[];
  generatedAt: string;
}
