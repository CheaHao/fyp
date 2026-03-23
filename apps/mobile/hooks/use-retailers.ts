import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  Supermarket,
  Store,
  ProductListing,
  PaginatedParams,
} from '@/types';

// ── Supermarkets ──

const supermarketKeys = {
  all: ['supermarkets'] as const,
  list: () => [...supermarketKeys.all, 'list'] as const,
  detail: (id: string) => [...supermarketKeys.all, 'detail', id] as const,
};

export function useSupermarkets() {
  return useQuery({
    queryKey: supermarketKeys.list(),
    queryFn: () => apiClient.get<PaginatedResponse<Supermarket>>('/supermarkets?limit=100'),
    staleTime: STALE_TIME_LIST * 4,
  });
}

// ── Stores ──

const storeKeys = {
  all: ['stores'] as const,
  list: (params: PaginatedParams & { supermarketId?: string }) =>
    [...storeKeys.all, 'list', params] as const,
  detail: (id: string) => [...storeKeys.all, 'detail', id] as const,
};

export function useStores(params: PaginatedParams & { supermarketId?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, supermarketId } = params;
  return useQuery({
    queryKey: storeKeys.list({ page, limit, supermarketId }),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (supermarketId) qs.set('supermarketId', supermarketId);
      return apiClient.get<PaginatedResponse<Store>>(`/stores?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useStore(id: string) {
  return useQuery({
    queryKey: storeKeys.detail(id),
    queryFn: () => apiClient.get<Store>(`/stores/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

// ── Product Listings ──

const listingKeys = {
  all: ['product-listings'] as const,
  list: (params: PaginatedParams & { productId?: string; supermarketId?: string }) =>
    [...listingKeys.all, 'list', params] as const,
};

export function useProductListings(
  params: PaginatedParams & { productId?: string; supermarketId?: string } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, productId, supermarketId } = params;
  return useQuery({
    queryKey: listingKeys.list({ page, limit, productId, supermarketId }),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (productId) qs.set('productId', productId);
      if (supermarketId) qs.set('supermarketId', supermarketId);
      return apiClient.get<PaginatedResponse<ProductListing>>(`/product-listings?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}
