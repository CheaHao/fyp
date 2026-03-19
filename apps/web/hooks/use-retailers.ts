import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  Supermarket,
  Store,
  ProductListing,
  CreateSupermarketInput,
  UpdateSupermarketInput,
  CreateStoreInput,
  UpdateStoreInput,
  CreateProductListingInput,
  UpdateProductListingInput,
  PaginatedParams,
} from '@/types';

// ── Supermarkets ──

const supermarketKeys = {
  all: ['supermarkets'] as const,
  lists: () => [...supermarketKeys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...supermarketKeys.lists(), params] as const,
  detail: (id: string) => [...supermarketKeys.all, 'detail', id] as const,
};

export function useSupermarkets(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: supermarketKeys.list({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Supermarket>>(`/supermarkets?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useSupermarket(id: string) {
  return useQuery({
    queryKey: supermarketKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<Supermarket>>(`/supermarkets/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSupermarketInput) =>
      apiClient.post<ApiResponse<Supermarket>>('/supermarkets', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: supermarketKeys.lists() }),
  });
}

export function useUpdateSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSupermarketInput }) =>
      apiClient.patch<ApiResponse<Supermarket>>(`/supermarkets/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: supermarketKeys.lists() }),
  });
}

export function useDeleteSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/supermarkets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: supermarketKeys.lists() }),
  });
}

// ── Stores ──

const storeKeys = {
  all: ['stores'] as const,
  lists: () => [...storeKeys.all, 'list'] as const,
  list: (params: PaginatedParams & { supermarketId?: string }) =>
    [...storeKeys.lists(), params] as const,
  detail: (id: string) => [...storeKeys.all, 'detail', id] as const,
};

export function useStores(params: PaginatedParams & { supermarketId?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, supermarketId } = params;
  return useQuery({
    queryKey: storeKeys.list({ page, limit, supermarketId }),
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (supermarketId) sp.set('supermarketId', supermarketId);
      return apiClient.get<PaginatedResponse<Store>>(`/stores?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useStore(id: string) {
  return useQuery({
    queryKey: storeKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<Store>>(`/stores/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateStoreInput) => apiClient.post<ApiResponse<Store>>('/stores', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: storeKeys.lists() }),
  });
}

export function useUpdateStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateStoreInput }) =>
      apiClient.patch<ApiResponse<Store>>(`/stores/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: storeKeys.lists() }),
  });
}

export function useDeleteStore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/stores/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: storeKeys.lists() }),
  });
}

// ── Product Listings ──

const listingKeys = {
  all: ['product-listings'] as const,
  lists: () => [...listingKeys.all, 'list'] as const,
  list: (
    params: PaginatedParams & {
      productId?: string;
      supermarketId?: string;
    },
  ) => [...listingKeys.lists(), params] as const,
  detail: (id: string) => [...listingKeys.all, 'detail', id] as const,
};

export function useProductListings(
  params: PaginatedParams & {
    productId?: string;
    supermarketId?: string;
  } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, productId, supermarketId } = params;
  return useQuery({
    queryKey: listingKeys.list({ page, limit, productId, supermarketId }),
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (productId) sp.set('productId', productId);
      if (supermarketId) sp.set('supermarketId', supermarketId);
      return apiClient.get<PaginatedResponse<ProductListing>>(`/product-listings?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useProductListing(id: string) {
  return useQuery({
    queryKey: listingKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<ProductListing>>(`/product-listings/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateProductListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProductListingInput) =>
      apiClient.post<ApiResponse<ProductListing>>('/product-listings', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.lists() }),
  });
}

export function useUpdateProductListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductListingInput }) =>
      apiClient.patch<ApiResponse<ProductListing>>(`/product-listings/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.lists() }),
  });
}

export function useDeleteProductListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/product-listings/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: listingKeys.lists() }),
  });
}
