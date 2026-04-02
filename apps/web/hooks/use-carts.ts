import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_DETAIL, STALE_TIME_LIST } from '@/lib/constants';
import type {
  AddCartItemInput,
  AvailabilityResponse,
  ApiResponse,
  Cart,
  CartComparisonResponse,
  CartDetail,
  UpdateCartInput,
  UpdateCartItemInput,
} from '@/types';

function unwrap<T>(value: T | ApiResponse<T>): T {
  if (value && typeof value === 'object' && 'data' in value) {
    return (value as ApiResponse<T>).data;
  }
  return value as T;
}

const keys = {
  all: ['carts'] as const,
  myCart: () => [...keys.all, 'my-cart'] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  compare: (id: string) => [...keys.all, 'compare', id] as const,
};

export function useMyCart() {
  return useQuery({
    queryKey: keys.myCart(),
    queryFn: async () => {
      const response = await apiClient.get<Cart | ApiResponse<Cart>>('/carts');
      return unwrap(response);
    },
    staleTime: STALE_TIME_LIST,
  });
}

// Compatibility alias for existing imports.
export function useCarts() {
  return useMyCart();
}

export function useCart(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: async () => {
      const response = await apiClient.get<CartDetail | ApiResponse<CartDetail>>(`/carts/${id}`);
      return unwrap(response);
    },
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCartComparison(
  id: string,
  location?: { latitude: number; longitude: number } | null,
  radiusKm = 15,
) {
  return useQuery({
    queryKey: [...keys.compare(id), location?.latitude, location?.longitude, radiusKm],
    queryFn: async () => {
      const response = await apiClient.get<
        CartComparisonResponse | ApiResponse<CartComparisonResponse>
      >(
        `/carts/${id}/compare?lat=${location!.latitude}&lon=${location!.longitude}&radiusKm=${radiusKm}`,
      );
      return unwrap(response);
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!id && !!location,
  });
}

export function useCheckAvailability() {
  return useMutation({
    mutationFn: async ({
      cartId,
      lat,
      lon,
      radiusKm,
    }: {
      cartId: string;
      lat: number;
      lon: number;
      radiusKm?: number;
    }) => {
      const response = await apiClient.post<
        AvailabilityResponse | ApiResponse<AvailabilityResponse>
      >(`/carts/${cartId}/check-availability`, {
        lat,
        lon,
        radiusKm,
      });
      return unwrap(response);
    },
  });
}

export function useEnsureCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<Cart | ApiResponse<Cart>>('/carts', {});
      return unwrap(response);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.myCart() }),
  });
}

// Compatibility alias for existing imports.
export function useCreateCart() {
  return useEnsureCart();
}

export function useUpdateCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCartInput }) =>
      apiClient.patch(`/carts/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.myCart() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

export function useDeleteCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/carts/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useAddCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cartId, ...data }: { cartId: string } & AddCartItemInput) =>
      apiClient.post(`/carts/${cartId}/items`, data),
    onSuccess: (_, { cartId }) => {
      qc.invalidateQueries({ queryKey: keys.myCart() });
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
      data,
    }: {
      cartId: string;
      itemId: string;
      data: UpdateCartItemInput;
    }) => apiClient.patch(`/carts/${cartId}/items/${itemId}`, data),
    onSuccess: (_, { cartId }) => {
      qc.invalidateQueries({ queryKey: keys.myCart() });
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
      qc.invalidateQueries({ queryKey: keys.myCart() });
      qc.invalidateQueries({ queryKey: keys.detail(cartId) });
      qc.invalidateQueries({ queryKey: keys.compare(cartId) });
    },
  });
}
