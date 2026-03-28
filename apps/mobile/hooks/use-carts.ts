import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL } from '@/lib/constants';
import type { Cart, CartDetail, CartComparisonResponse, AvailabilityResponse } from '@/types';

const keys = {
  all: ['carts'] as const,
  myCart: () => [...keys.all, 'my-cart'] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  compare: (id: string) => [...keys.all, 'compare', id] as const,
};

/** GET /carts — returns the user's single cart (one-cart model). */
export function useMyCart() {
  return useQuery({
    queryKey: keys.myCart(),
    queryFn: () => apiClient.get<Cart>('/carts'),
    staleTime: STALE_TIME_LIST,
  });
}

/** GET /carts/:id — full cart detail with items. */
export function useCart(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<CartDetail>(`/carts/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCartComparison(
  id: string,
  location?: { latitude: number; longitude: number } | null,
  radiusKm = 15,
) {
  const hasLocation = !!location;
  return useQuery({
    queryKey: [...keys.compare(id), location?.latitude, location?.longitude, radiusKm],
    queryFn: () =>
      apiClient.get<CartComparisonResponse>(
        `/carts/${id}/compare?lat=${location!.latitude}&lon=${location!.longitude}&radiusKm=${radiusKm}`,
      ),
    staleTime: STALE_TIME_LIST,
    enabled: !!id && hasLocation,
  });
}

/** POST /carts/:id/check-availability — pre-comparison availability check. */
export function useCheckAvailability() {
  return useMutation({
    mutationFn: ({
      cartId,
      lat,
      lon,
      radiusKm,
    }: {
      cartId: string;
      lat: number;
      lon: number;
      radiusKm?: number;
    }) =>
      apiClient.post<AvailabilityResponse>(`/carts/${cartId}/check-availability`, {
        lat,
        lon,
        radiusKm,
      }),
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
      quantity,
    }: {
      cartId: string;
      itemId: string;
      quantity: number;
    }) => apiClient.patch(`/carts/${cartId}/items/${itemId}`, { quantity }),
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

/**
 * POST /carts — ensures the user's cart exists (getOrCreate on backend).
 * Returns the cart. Used internally; consumers should use useMyCart() for reads.
 */
export function useEnsureCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<Cart>('/carts', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.myCart() }),
  });
}
