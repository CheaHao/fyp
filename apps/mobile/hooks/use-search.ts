import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, SearchResult } from '@/types';

interface SearchParams {
  q: string;
  categoryId?: string;
  supermarketId?: string;
  aidProgramId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';
  limit?: number;
}

const keys = {
  all: ['search'] as const,
  products: (params: Omit<SearchParams, 'limit'>) => [...keys.all, 'products', params] as const,
};

export function useSearchProducts(params: SearchParams) {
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
    queryKey: keys.products({
      q,
      categoryId,
      supermarketId,
      aidProgramId,
      minPrice,
      maxPrice,
      sort,
    }),
    queryFn: async ({ pageParam = 1 }) => {
      const qs = new URLSearchParams({
        page: String(pageParam),
        limit: String(limit),
      });
      if (q) qs.set('q', q);
      if (categoryId) qs.set('categoryId', categoryId);
      if (supermarketId) qs.set('supermarketId', supermarketId);
      if (aidProgramId) qs.set('aidProgramId', aidProgramId);
      if (minPrice !== undefined) qs.set('minPrice', String(minPrice));
      if (maxPrice !== undefined) qs.set('maxPrice', String(maxPrice));
      if (sort) qs.set('sort', sort);

      return apiClient.get<PaginatedResponse<SearchResult>>(`/search/products?${qs}`);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const nextPage = lastPage.page + 1;
      const totalPages = Math.ceil(lastPage.total / lastPage.limit);
      return nextPage <= totalPages ? nextPage : undefined;
    },
    enabled: q.length >= 2 || !!categoryId || !!aidProgramId,
    staleTime: STALE_TIME_LIST,
  });
}

export function useFeaturedProducts(limit = 10) {
  return useQuery({
    queryKey: [...keys.all, 'featured', limit] as const,
    queryFn: () => {
      const qs = new URLSearchParams({
        page: '1',
        limit: String(limit),
        sort: 'price_asc',
      });
      return apiClient.get<PaginatedResponse<SearchResult>>(`/search/products?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}
