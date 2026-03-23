import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  Cart,
  CartDetail,
  CartComparisonRetailer,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['carts'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  compare: (id: string) => [...keys.all, 'compare', id] as const,
};

export function useCarts(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () => apiClient.get<PaginatedResponse<Cart>>(`/carts?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useCart(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<CartDetail>(`/carts/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCartComparison(id: string) {
  return useQuery({
    queryKey: keys.compare(id),
    queryFn: () => apiClient.get<CartComparisonRetailer[]>(`/carts/${id}/compare`),
    staleTime: STALE_TIME_LIST,
    enabled: !!id,
  });
}

export function useCreateCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string }) => apiClient.post<Cart>('/carts', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; status?: string } }) =>
      apiClient.patch<Cart>(`/carts/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

export function useDeleteCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/carts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useAddCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      productId,
      quantity,
    }: {
      cartId: string;
      productId: string;
      quantity?: number;
    }) => apiClient.post(`/carts/${cartId}/items`, { productId, quantity }),
    onSuccess: (_, { cartId }) => {
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
      qc.invalidateQueries({ queryKey: keys.compare(cartId) });
    },
  });
}

export function useUpdateCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      itemId,
      quantity,
    }: {
      cartId: string;
      itemId: string;
      quantity: number;
    }) => apiClient.patch(`/carts/${cartId}/items/${itemId}`, { quantity }),
    onSuccess: (_, { cartId }) => {
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
    },
  });
}

export function useRemoveCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cartId, itemId }: { cartId: string; itemId: string }) =>
      apiClient.delete(`/carts/${cartId}/items/${itemId}`),
    onSuccess: (_, { cartId }) => {
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
      qc.invalidateQueries({ queryKey: keys.compare(cartId) });
    },
  });
}
