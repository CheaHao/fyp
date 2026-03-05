import { carts, cartItems } from '@database/schema';

// ─── Carts ──────────────────────────────────────────────────────────────────

export type Cart = typeof carts.$inferSelect;
export type NewCart = typeof carts.$inferInsert;

// ─── Cart Items ─────────────────────────────────────────────────────────────

export type CartItem = typeof cartItems.$inferSelect;
export type NewCartItem = typeof cartItems.$inferInsert;

// ─── Comparison ─────────────────────────────────────────────────────────────

export interface ComparisonItem {
  productId: string;
  brand: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  listingId: string;
  price: string;
  unitPrice: string | null;
  unitPriceUnit: string | null;
  available: boolean;
}

export interface RetailerPriceComparison {
  supermarketId: string;
  supermarketName: string;
  items: ComparisonItem[];
  totalCost: number;
  availableCount: number;
  totalItems: number;
}
