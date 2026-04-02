import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  Product,
  CreateProductInput,
  UpdateProductInput,
  PaginatedParams,
} from '@/types';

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
      const searchParams = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (categoryId) searchParams.set('categoryId', categoryId);
      return apiClient.get<PaginatedResponse<Product>>(`/products?${searchParams}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: async () => {
      const response = await apiClient.get<Product | ApiResponse<Product>>(`/products/${id}`);
      if (response && typeof response === 'object' && 'data' in response) {
        return (response as ApiResponse<Product>).data;
      }
      return response as Product;
    },
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useProductsByIds(ids: string[]) {
  const uniqueIds = useMemo(() => [...new Set(ids.filter(Boolean))], [ids]);

  const queries = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: keys.detail(id),
      queryFn: async () => {
        const response = await apiClient.get<Product | ApiResponse<Product>>(`/products/${id}`);
        if (response && typeof response === 'object' && 'data' in response) {
          return (response as ApiResponse<Product>).data;
        }
        return response as Product;
      },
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

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProductInput) =>
      apiClient.post<ApiResponse<Product>>('/products', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductInput }) =>
      apiClient.patch<ApiResponse<Product>>(`/products/${id}`, data),
    onSuccess: async (_, { id }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.lists() }),
        qc.invalidateQueries({ queryKey: keys.detail(id) }),
      ]);
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}
