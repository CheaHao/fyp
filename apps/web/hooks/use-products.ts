import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    queryFn: () => apiClient.get<ApiResponse<Product>>(`/products/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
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
