import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, ApiResponse, DiscoveredProduct, PaginatedParams } from '@/types';

const keys = {
  all: ['discovered-products'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams & { status?: string }) => [...keys.lists(), params] as const,
};

export function useDiscoveredProducts(params: PaginatedParams & { status?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, status } = params;
  return useQuery({
    queryKey: keys.list({ page, limit, status }),
    queryFn: () => {
      const sp = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (status) sp.set('status', status);
      return apiClient.get<PaginatedResponse<DiscoveredProduct>>(`/discovered-products?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useUpdateDiscoveredProductStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch<ApiResponse<DiscoveredProduct>>(`/discovered-products/${id}/status`, {
        status,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useConvertDiscoveredProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { categoryId?: string; unitLabel?: string; unitSize?: string };
    }) => apiClient.post<ApiResponse<unknown>>(`/discovered-products/${id}/convert`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useLinkDiscoveredProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, productId }: { id: string; productId: string }) =>
      apiClient.post<ApiResponse<unknown>>(`/discovered-products/${id}/link`, { productId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateDiscoveredProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        name?: string;
        brand?: string;
        price?: string;
        categoryHint?: string;
        sourceUrl?: string;
        imageUrl?: string;
        barcode?: string;
      };
    }) => apiClient.put<ApiResponse<DiscoveredProduct>>(`/discovered-products/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useDeleteDiscoveredProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<ApiResponse<{ message: string }>>(`/discovered-products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}
