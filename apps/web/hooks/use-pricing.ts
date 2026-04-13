import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  CurrentPrice,
  PriceHistory,
  DailyPriceHistory,
  PricePrediction,
  CreateCurrentPriceInput,
  UpdateCurrentPriceInput,
  PaginatedParams,
} from '@/types';

// ── Current Prices ──

const currentPriceKeys = {
  all: ['current-prices'] as const,
  lists: () => [...currentPriceKeys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...currentPriceKeys.lists(), params] as const,
  detail: (id: string) => [...currentPriceKeys.all, 'detail', id] as const,
};

export function useCurrentPrices(
  params: PaginatedParams & {
    supermarketId?: string;
    productId?: string;
    categoryId?: string;
  } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, supermarketId, productId, categoryId } = params;
  return useQuery({
    queryKey: currentPriceKeys.list({ page, limit, supermarketId, productId, categoryId } as any),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (supermarketId) qs.set('supermarketId', supermarketId);
      if (productId) qs.set('productId', productId);
      if (categoryId) qs.set('categoryId', categoryId);
      return apiClient.get<PaginatedResponse<CurrentPrice>>(`/current-prices?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useCurrentPrice(id: string) {
  return useQuery({
    queryKey: currentPriceKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<CurrentPrice>>(`/current-prices/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateCurrentPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCurrentPriceInput) =>
      apiClient.post<ApiResponse<CurrentPrice>>('/current-prices', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: currentPriceKeys.lists() }),
  });
}

export function useUpdateCurrentPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCurrentPriceInput }) =>
      apiClient.patch<ApiResponse<CurrentPrice>>(`/current-prices/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: currentPriceKeys.lists() }),
  });
}

export function useDeleteCurrentPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/current-prices/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: currentPriceKeys.lists() }),
  });
}

// ── Price History ──

const historyKeys = {
  all: ['price-histories'] as const,
  lists: () => [...historyKeys.all, 'list'] as const,
  list: (
    params: PaginatedParams & {
      productListingId?: string;
      startDate?: string;
      endDate?: string;
    },
  ) => [...historyKeys.lists(), params] as const,
};

export function usePriceHistories(
  params: PaginatedParams & {
    productListingId?: string;
    startDate?: string;
    endDate?: string;
  } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, productListingId, startDate, endDate } = params;
  return useQuery({
    queryKey: historyKeys.list({ page, limit, productListingId, startDate, endDate }),
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (productListingId) sp.set('productListingId', productListingId);
      if (startDate) sp.set('startDate', startDate);
      if (endDate) sp.set('endDate', endDate);
      return apiClient.get<PaginatedResponse<PriceHistory>>(`/price-histories?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!productListingId,
  });
}

// ── Daily Price History ──

const dailyHistoryKeys = {
  all: ['daily-price-histories'] as const,
  list: (params: {
    productId?: string;
    productListingId?: string;
    startDate?: string;
    endDate?: string;
  }) => [...dailyHistoryKeys.all, params] as const,
};

export function useDailyPriceHistory(
  params: {
    productId?: string;
    productListingId?: string;
    startDate?: string;
    endDate?: string;
  } = {},
) {
  const { productId, productListingId, startDate, endDate } = params;
  return useQuery({
    queryKey: dailyHistoryKeys.list({ productId, productListingId, startDate, endDate }),
    queryFn: () => {
      const sp = new URLSearchParams();
      if (productId) sp.set('productId', productId);
      if (productListingId) sp.set('productListingId', productListingId);
      if (startDate) sp.set('startDate', startDate);
      if (endDate) sp.set('endDate', endDate);
      return apiClient.get<{ data: DailyPriceHistory[] }>(`/price-histories/daily?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
    enabled: (!!productId || !!productListingId) && !!startDate && !!endDate,
  });
}

// ── Price Predictions ──

const predictionKeys = {
  all: ['price-predictions'] as const,
  byProduct: (productId: string) => [...predictionKeys.all, 'product', productId] as const,
  latest: (productId: string) => [...predictionKeys.all, 'latest', productId] as const,
};

export function usePricePredictions(productId: string) {
  return useQuery({
    queryKey: predictionKeys.byProduct(productId),
    queryFn: () =>
      apiClient.get<PaginatedResponse<PricePrediction>>(`/price-predictions/product/${productId}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!productId,
  });
}

export function useLatestPrediction(productId: string) {
  return useQuery({
    queryKey: predictionKeys.latest(productId),
    queryFn: async () => {
      try {
        return await apiClient.get<ApiResponse<PricePrediction>>(
          `/price-predictions/product/${productId}/latest`,
        );
      } catch (err: unknown) {
        if (err instanceof ApiError && err.statusCode === 404) {
          return null;
        }
        throw err;
      }
    },
    staleTime: STALE_TIME_DETAIL,
    enabled: !!productId,
    retry: false,
  });
}

export function useTriggerForecast() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId?: string) =>
      apiClient.post<{ message: string; jobId?: string; requestId?: string }>(
        '/price-predictions/forecast/trigger',
        productId ? { productId } : {},
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: predictionKeys.all });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['queues'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useStopForecast() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient.post<{ message: string; jobIds: string[] }>('/price-predictions/forecast/stop'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: predictionKeys.all });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['queues'] });
    },
  });
}
