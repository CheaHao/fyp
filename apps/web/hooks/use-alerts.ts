import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  AlertRule,
  AlertEvent,
  CreateAlertRuleInput,
  UpdateAlertRuleInput,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['alerts'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  events: (ruleId: string, params: PaginatedParams) =>
    [...keys.all, 'events', ruleId, params] as const,
};

export function useAlertRules(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AlertRule>>(`/alerts/rules?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useAlertRule(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<AlertRule>>(`/alerts/rules/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useAlertEvents(ruleId: string, params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.events(ruleId, { page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AlertEvent>>(
        `/alerts/rules/${ruleId}/events?page=${page}&limit=${limit}`,
      ),
    staleTime: STALE_TIME_LIST,
    enabled: !!ruleId,
  });
}

export function useCreateAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAlertRuleInput) =>
      apiClient.post<ApiResponse<AlertRule>>('/alerts/rules', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAlertRuleInput }) =>
      apiClient.patch<ApiResponse<AlertRule>>(`/alerts/rules/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

export function useDeleteAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/alerts/rules/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}
