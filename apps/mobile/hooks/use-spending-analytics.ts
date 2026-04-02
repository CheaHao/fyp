import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_DETAIL } from '@/lib/constants';
import type { MonthlyAnalytics, CategoryBreakdown, StoreBreakdown, SpendingTrend } from '@/types';

interface MonthlyAnalyticsResponse {
  month: string;
  totalAmount: number;
  transactionCount: number;
}

interface CategoryBreakdownResponse {
  categoryId: string | null;
  categoryName: string | null;
  totalAmount: number;
  itemCount: number;
  percentage: number;
}

interface StoreBreakdownResponse {
  storeId: string | null;
  storeName: string | null;
  supermarketName: string | null;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

interface SpendingTrendResponse {
  period: string;
  totalAmount: number;
  transactionCount: number;
  averagePerTransaction: number;
}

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
    queryFn: () =>
      apiClient
        .get<{ data: MonthlyAnalyticsResponse[] }>('/spending/analytics/monthly')
        .then((res) => res.data),
    select: (data): MonthlyAnalytics[] =>
      data.map((item) => ({
        month: item.month,
        total: Number(item.totalAmount ?? 0),
        transactionCount: Number(item.transactionCount ?? 0),
      })),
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
      return apiClient
        .get<{
          data: CategoryBreakdownResponse[];
        }>(`/spending/analytics/by-category${q ? `?${q}` : ''}`)
        .then((res) => res.data);
    },
    select: (data): CategoryBreakdown[] =>
      data.map((item) => ({
        categoryId: item.categoryId ?? 'uncategorized',
        categoryName: item.categoryName ?? 'Uncategorized',
        total: Number(item.totalAmount ?? 0),
        itemCount: Number(item.itemCount ?? 0),
        percentage: Number(item.percentage ?? 0),
      })),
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
      return apiClient
        .get<{ data: StoreBreakdownResponse[] }>(`/spending/analytics/by-store${q ? `?${q}` : ''}`)
        .then((res) => res.data);
    },
    select: (data): StoreBreakdown[] =>
      data.map((item) => ({
        storeId: item.storeId ?? 'unknown-store',
        storeName: item.storeName ?? 'Unknown store',
        supermarketName: item.supermarketName ?? 'Unknown supermarket',
        total: Number(item.totalAmount ?? 0),
        transactionCount: Number(item.transactionCount ?? 0),
        percentage: Number(item.percentage ?? 0),
      })),
    staleTime: STALE_TIME_DETAIL,
  });
}

export function useSpendingTrends(params: {
  period: 'monthly' | 'weekly';
  startDate?: string;
  endDate?: string;
}) {
  return useQuery({
    queryKey: keys.trends(params as Record<string, string>),
    queryFn: () => {
      const qs = new URLSearchParams({ period: params.period });
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      return apiClient
        .get<{ data: SpendingTrendResponse[] }>(`/spending/analytics/trends?${qs}`)
        .then((res) => res.data);
    },
    select: (data): SpendingTrend[] =>
      data.map((item) => ({
        period: item.period,
        total: Number(item.totalAmount ?? 0),
        transactionCount: Number(item.transactionCount ?? 0),
        averagePerTransaction: Number(item.averagePerTransaction ?? 0),
      })),
    staleTime: STALE_TIME_DETAIL,
  });
}
