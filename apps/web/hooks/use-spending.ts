import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, getAccessToken } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  SpendingTransaction,
  CreateSpendingInput,
  UpdateSpendingInput,
  MonthlyAnalytics,
  CategoryBreakdown,
  StoreBreakdown,
  SpendingTrend,
  Recommendation,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['spending'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  analytics: () => [...keys.all, 'analytics'] as const,
  monthly: () => [...keys.analytics(), 'monthly'] as const,
  byCategory: (params: Record<string, unknown>) =>
    [...keys.analytics(), 'by-category', params] as const,
  byStore: (params: Record<string, unknown>) => [...keys.analytics(), 'by-store', params] as const,
  trends: (params: Record<string, unknown>) => [...keys.analytics(), 'trends', params] as const,
  recommendations: () => [...keys.all, 'recommendations'] as const,
};

export function useSpending(
  params: PaginatedParams & {
    startDate?: string;
    endDate?: string;
    storeId?: string;
    categoryId?: string;
  } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, startDate, endDate, storeId, categoryId } = params;
  return useQuery({
    queryKey: keys.list({ page, limit, startDate, endDate, storeId, categoryId }),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      if (storeId) qs.set('storeId', storeId);
      if (categoryId) qs.set('categoryId', categoryId);
      return apiClient.get<PaginatedResponse<SpendingTransaction>>(`/spending?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!getAccessToken(),
  });
}

export function useSpendingDetail(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<SpendingTransaction>>(`/spending/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useCreateSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSpendingInput) =>
      apiClient.post<ApiResponse<SpendingTransaction>>('/spending', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.analytics() });
    },
  });
}

export function useUpdateSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSpendingInput }) =>
      apiClient.patch<ApiResponse<SpendingTransaction>>(`/spending/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
      qc.invalidateQueries({ queryKey: keys.analytics() });
    },
  });
}

export function useDeleteSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/spending/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.analytics() });
    },
  });
}

export function useMonthlyAnalytics() {
  return useQuery({
    queryKey: keys.monthly(),
    queryFn: () => apiClient.get<ApiResponse<MonthlyAnalytics[]>>('/spending/analytics/monthly'),
    staleTime: STALE_TIME_LIST,
    enabled: !!getAccessToken(),
  });
}

export function useCategoryBreakdown(params: { startDate?: string; endDate?: string } = {}) {
  return useQuery({
    queryKey: keys.byCategory(params),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      const query = qs.toString();
      return apiClient.get<ApiResponse<CategoryBreakdown[]>>(
        `/spending/analytics/by-category${query ? `?${query}` : ''}`,
      );
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!getAccessToken(),
  });
}

export function useStoreBreakdown(params: { startDate?: string; endDate?: string } = {}) {
  return useQuery({
    queryKey: keys.byStore(params),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      const query = qs.toString();
      return apiClient.get<ApiResponse<StoreBreakdown[]>>(
        `/spending/analytics/by-store${query ? `?${query}` : ''}`,
      );
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!getAccessToken(),
  });
}

export function useSpendingTrends(
  params: { period?: string; startDate?: string; endDate?: string } = {},
) {
  return useQuery({
    queryKey: keys.trends(params),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (params.period) qs.set('period', params.period);
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      const query = qs.toString();
      return apiClient.get<ApiResponse<SpendingTrend[]>>(
        `/spending/analytics/trends${query ? `?${query}` : ''}`,
      );
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!getAccessToken(),
  });
}

export function useRecommendations() {
  return useQuery({
    queryKey: keys.recommendations(),
    queryFn: () =>
      apiClient.get<{ data: Recommendation[]; generatedAt: string }>(
        '/spending/recommendations',
      ),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!getAccessToken(),
  });
}
