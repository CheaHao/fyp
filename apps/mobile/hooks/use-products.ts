import { useMemo } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, Product, PaginatedParams } from '@/types';

const keys = {
  all: ['products'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams & { categoryId?: string }) => [...keys.lists(), params] as const,
  details: () => [...keys.all, 'detail'] as const,
  detail: (id: string) => [...keys.details(), id] as const,
};

export function useProducts(params: PaginatedParams & { categoryId?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, categoryId } = params;
  return useQuery({
    queryKey: keys.list({ page, limit, categoryId }),
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (categoryId) qs.set('categoryId', categoryId);
      return apiClient.get<PaginatedResponse<Product>>(`/products?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<Product>(`/products/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useProductsByIds(ids: string[]) {
  const uniqueIds = useMemo(() => [...new Set(ids.filter(Boolean))], [ids]);

  const queries = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: keys.detail(id),
      queryFn: () => apiClient.get<Product>(`/products/${id}`),
      staleTime: STALE_TIME_DETAIL,
      enabled: !!id,
    })),
  });

  const data = useMemo(() => {
    const map = new Map<string, Product>();
    queries.forEach((query, index) => {
      if (query.data) {
        map.set(uniqueIds[index], query.data);
      }
    });
    return map;
  }, [queries, uniqueIds]);

  return {
    data,
    isLoading: queries.some((query) => query.isLoading),
    isFetching: queries.some((query) => query.isFetching),
    isError: queries.some((query) => query.isError),
  };
}
