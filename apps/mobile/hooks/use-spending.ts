import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  SpendingTransaction,
  CreateSpendingInput,
  UpdateSpendingInput,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['spending'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams & { startDate?: string; endDate?: string }) =>
    [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
};

export function useSpending(
  params: PaginatedParams & { startDate?: string; endDate?: string } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, startDate, endDate } = params;
  return useQuery({
    queryKey: keys.list({ page, limit, startDate, endDate }),
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      return apiClient.get<PaginatedResponse<SpendingTransaction>>(`/spending?${qs}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useSpendingDetail(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<SpendingTransaction>(`/spending/${id}`),
    enabled: !!id,
  });
}

export function useCreateSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSpendingInput) =>
      apiClient.post<SpendingTransaction>('/spending', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: ['spending-analytics'] });
      qc.invalidateQueries({ queryKey: ['spending', 'recommendations'] });
    },
  });
}

export function useDeleteSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/spending/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: ['spending-analytics'] });
      qc.invalidateQueries({ queryKey: ['spending', 'recommendations'] });
    },
  });
}

export function useUpdateSpending() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSpendingInput }) =>
      apiClient.patch<SpendingTransaction>(`/spending/${id}`, data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(variables.id) });
      qc.invalidateQueries({ queryKey: ['spending-analytics'] });
      qc.invalidateQueries({ queryKey: ['spending', 'recommendations'] });
    },
  });
}
