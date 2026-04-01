import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, SearchProductResult, SearchProductsParams } from '@/types';

const keys = {
  all: ['search'] as const,
  products: (params: SearchProductsParams) => [...keys.all, 'products', params] as const,
  featured: (limit: number) => [...keys.all, 'featured', limit] as const,
  popular: (limit: number) => [...keys.all, 'popular', limit] as const,
};

export function useFeaturedProducts(limit = 6) {
  return useQuery({
    queryKey: keys.popular(limit),
    queryFn: () => apiClient.get<SearchProductResult[]>(`/products/popular?limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useSearchProducts(params: SearchProductsParams = {}) {
  const {
    q,
    categoryId,
    supermarketId,
    aidProgramId,
    minPrice,
    maxPrice,
    sort,
    limit = DEFAULT_PAGE_SIZE,
  } = params;
  return useInfiniteQuery({
    queryKey: keys.products(params),
    queryFn: ({ pageParam = 1 }) => {
      const qs = new URLSearchParams({ page: String(pageParam), limit: String(limit) });
      if (q && q.length >= 2) qs.set('q', q);
      if (categoryId) qs.set('categoryId', categoryId);
      if (supermarketId) qs.set('supermarketId', supermarketId);
      if (aidProgramId) qs.set('aidProgramId', aidProgramId);
      if (minPrice !== undefined) qs.set('minPrice', String(minPrice));
      if (maxPrice !== undefined) qs.set('maxPrice', String(maxPrice));
      if (sort) qs.set('sort', sort);
      return apiClient.get<PaginatedResponse<SearchProductResult>>(`/search/products?${qs}`);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const totalPages = Math.ceil(lastPage.total / (lastPage.limit || limit));
      return lastPage.page < totalPages ? lastPage.page + 1 : undefined;
    },
    staleTime: STALE_TIME_LIST,
    enabled:
      params.q === undefined ||
      (params.q !== undefined && params.q.length >= 2) ||
      !!categoryId ||
      !!supermarketId ||
      !!aidProgramId,
  });
}
