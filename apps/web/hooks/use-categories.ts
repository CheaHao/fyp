import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['categories'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
};

export function useCategories(params: PaginatedParams = {}) {
  const { page = 1, limit = 50 } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Category>>(`/categories?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useCategory(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<Category>>(`/categories/${id}`),
    enabled: !!id,
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCategoryInput) =>
      apiClient.post<ApiResponse<Category>>('/categories', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCategoryInput }) =>
      apiClient.patch<ApiResponse<Category>>(`/categories/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}
