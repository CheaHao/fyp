import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_DETAIL } from '@/lib/constants';
import type { MonthlyAnalytics, CategoryBreakdown, StoreBreakdown, SpendingTrend } from '@/types';

const keys = {
  all: ['spending-analytics'] as const,
  monthly: () => [...keys.all, 'monthly'] as const,
  byCategory: (params?: Record<string, string>) => [...keys.all, 'by-category', params] as const,
  byStore: (params?: Record<string, string>) => [...keys.all, 'by-store', params] as const,
  trends: (params: Record<string, string>) => [...keys.all, 'trends', params] as const,
};

export function useMonthlyAnalytics() {
  return useQuery({
    queryKey: keys.monthly(),
    queryFn: () => apiClient.get<MonthlyAnalytics[]>('/spending/analytics/monthly'),
    staleTime: STALE_TIME_DETAIL,
  });
}

export function useCategoryBreakdown(params?: { startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: keys.byCategory(params as Record<string, string>),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (params?.startDate) qs.set('startDate', params.startDate);
      if (params?.endDate) qs.set('endDate', params.endDate);
      const q = qs.toString();
      return apiClient.get<CategoryBreakdown[]>(
        `/spending/analytics/by-category${q ? `?${q}` : ''}`,
      );
    },
    staleTime: STALE_TIME_DETAIL,
  });
}

export function useStoreBreakdown(params?: { startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: keys.byStore(params as Record<string, string>),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (params?.startDate) qs.set('startDate', params.startDate);
      if (params?.endDate) qs.set('endDate', params.endDate);
      const q = qs.toString();
      return apiClient.get<StoreBreakdown[]>(`/spending/analytics/by-store${q ? `?${q}` : ''}`);
    },
    staleTime: STALE_TIME_DETAIL,
  });
}

export function useSpendingTrends(params: {
  period: 'daily' | 'monthly' | 'yearly';
  startDate?: string;
  endDate?: string;
}) {
  return useQuery({
    queryKey: keys.trends(params as Record<string, string>),
    queryFn: () => {
      const qs = new URLSearchParams({ period: params.period });
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      return apiClient.get<SpendingTrend[]>(`/spending/analytics/trends?${qs}`);
    },
    staleTime: STALE_TIME_DETAIL,
  });
}
