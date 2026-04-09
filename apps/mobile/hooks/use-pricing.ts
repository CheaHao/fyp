import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiError } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  CurrentPrice,
  PriceHistory,
  DailyPriceHistory,
  PricePrediction,
  PaginatedParams,
} from '@/types';

// ── Current Prices ──

const currentPriceKeys = {
  all: ['current-prices'] as const,
  list: (params: Record<string, unknown>) => [...currentPriceKeys.all, 'list', params] as const,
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
    queryKey: currentPriceKeys.list({ page, limit, supermarketId, productId, categoryId }),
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

// ── Price History ──

const historyKeys = {
  all: ['price-histories'] as const,
  list: (params: Record<string, unknown>) => [...historyKeys.all, 'list', params] as const,
};

export function usePriceHistories(
  params: PaginatedParams & {
    productListingId?: string;
    startDate?: string;
    endDate?: string;
  } = {},
) {
  const { page = 1, limit = 100, productListingId, startDate, endDate } = params;
  return useQuery({
    queryKey: historyKeys.list({ page, limit, productListingId, startDate, endDate }),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (productListingId) qs.set('productListingId', productListingId);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      return apiClient.get<PaginatedResponse<PriceHistory>>(`/price-histories?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!productListingId,
  });
}

// ── Daily Price History (aggregated, one row per day) ──

const dailyHistoryKeys = {
  all: ['daily-price-histories'] as const,
  list: (params: Record<string, unknown>) => [...dailyHistoryKeys.all, 'list', params] as const,
};

export function useDailyPriceHistory(
  params: { productId?: string; productListingId?: string; startDate?: string; endDate?: string } = {},
) {
  const { productId, productListingId, startDate, endDate } = params;
  return useQuery({
    queryKey: dailyHistoryKeys.list({ productId, productListingId, startDate, endDate }),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (productId) qs.set('productId', productId);
      if (productListingId) qs.set('productListingId', productListingId);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      return apiClient.get<{ data: DailyPriceHistory[] }>(`/price-histories/daily?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
    enabled: (!!productId || !!productListingId) && !!startDate && !!endDate,
  });
}

// ── Predictions ──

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
        return await apiClient.get<PricePrediction>(
          `/price-predictions/product/${productId}/latest`,
        );
      } catch (err: unknown) {
        if (err instanceof ApiError && err.statusCode === 404) return null;
        throw err;
      }
    },
    staleTime: STALE_TIME_DETAIL,
    enabled: !!productId,
    retry: false,
  });
}
