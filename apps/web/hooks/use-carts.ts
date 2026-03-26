import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  Cart,
  CartDetail,
  CartComparisonResponse,
  CreateCartInput,
  UpdateCartInput,
  AddCartItemInput,
  UpdateCartItemInput,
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
    queryFn: () => apiClient.get<ApiResponse<CartDetail>>(`/carts/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCartComparison(id: string) {
  return useQuery({
    queryKey: keys.compare(id),
    queryFn: () => apiClient.get<ApiResponse<CartComparisonResponse>>(`/carts/${id}/compare`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCartInput) => apiClient.post<ApiResponse<Cart>>('/carts', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCartInput }) =>
      apiClient.patch<ApiResponse<Cart>>(`/carts/${id}`, data),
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

export function useAddCartItem(cartId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AddCartItemInput) => apiClient.post(`/carts/${cartId}/items`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
      qc.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}

export function useUpdateCartItem(cartId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: UpdateCartItemInput }) =>
      apiClient.patch(`/carts/${cartId}/items/${itemId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.detail(cartId) }),
  });
}

export function useRemoveCartItem(cartId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => apiClient.delete(`/carts/${cartId}/items/${itemId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
      qc.invalidateQueries({ queryKey: keys.lists() });
    },
  });
}
