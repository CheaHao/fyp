import { spendingTransactions, spendingItems } from '@database/schema';

// ─── Spending Transactions ──────────────────────────────────────────────────

export type SpendingTransaction = typeof spendingTransactions.$inferSelect;
export type NewSpendingTransaction = typeof spendingTransactions.$inferInsert;

// ─── Spending Items ─────────────────────────────────────────────────────────

export type SpendingItem = typeof spendingItems.$inferSelect;
export type NewSpendingItem = typeof spendingItems.$inferInsert;

// ─── Transaction with Items ─────────────────────────────────────────────────

export interface SpendingTransactionWithItems extends SpendingTransaction {
  spendingItems: SpendingItem[];
}

// ─── Analytics ──────────────────────────────────────────────────────────────

export interface MonthlySummary {
  [key: string]: unknown;
  month: string; // YYYY-MM
  totalAmount: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  [key: string]: unknown;
  categoryId: string | null;
  categoryName: string | null;
  totalAmount: number;
  itemCount: number;
  percentage: number;
}

export interface StoreBreakdown {
  [key: string]: unknown;
  storeId: string | null;
  storeName: string | null;
  supermarketName: string | null;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

export interface SpendingTrend {
  [key: string]: unknown;
  period: string; // YYYY-MM or YYYY-WW
  totalAmount: number;
  transactionCount: number;
  averagePerTransaction: number;
}
