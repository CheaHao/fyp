import { SearchSortBy } from '@valuetrack/shared-types';

// ─── Search Engine Interface (ADR-004: Postgres FTS now, Meilisearch later) ─

export const SEARCH_ENGINE = Symbol('SEARCH_ENGINE');

export interface SearchOptions {
  query: string;
  categoryId?: string;
  supermarketId?: string;
  aidProgramId?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy: SearchSortBy;
  page: number;
  limit: number;
}

export interface SearchProductItem {
  [key: string]: unknown;
  productId: string;
  name: string;
  brand: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  cheapestPrice: number | null;
  cheapestRetailer: string | null;
  retailerCount: number;
  isAidEligible: boolean;
  isActive: boolean;
}

export interface SearchResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ISearchEngine {
  /**
   * Search products by text query with optional filters, sorting, and pagination.
   */
  searchProducts(options: SearchOptions): Promise<SearchResult<SearchProductItem>>;

  /**
   * Index a product for search. No-op for PostgreSQL FTS (trigger handles it).
   * Used by Meilisearch implementation.
   */
  indexProduct(productId: string): Promise<void>;

  /**
   * Remove a product from the search index. No-op for PostgreSQL FTS.
   * Used by Meilisearch implementation.
   */
  removeProduct(productId: string): Promise<void>;
}
