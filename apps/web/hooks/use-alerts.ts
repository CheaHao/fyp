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

function unwrap<T>(value: T | ApiResponse<T>): T {
  if (value && typeof value === 'object' && 'data' in value && 'meta' in value) {
    return (value as ApiResponse<T>).data;
  }
  return value as T;
}

export function useAlertRules(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: async () => {
      const response = await apiClient.get<
        PaginatedResponse<AlertRule> | ApiResponse<PaginatedResponse<AlertRule>>
      >(`/alerts/rules?page=${page}&limit=${limit}`);
      return unwrap(response);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useAlertRule(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: async () => {
      const response = await apiClient.get<AlertRule | ApiResponse<AlertRule>>(`/alerts/rules/${id}`);
      return unwrap(response);
    },
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useAlertEvents(ruleId: string, params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.events(ruleId, { page, limit }),
    queryFn: async () => {
      const response = await apiClient.get<
        PaginatedResponse<AlertEvent> | ApiResponse<PaginatedResponse<AlertEvent>>
      >(`/alerts/rules/${ruleId}/events?page=${page}&limit=${limit}`);
      return unwrap(response);
    },
    staleTime: STALE_TIME_LIST,
    enabled: !!ruleId,
  });
}

export function useCreateAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateAlertRuleInput) => {
      const response = await apiClient.post<AlertRule | ApiResponse<AlertRule>>('/alerts/rules', data);
      return unwrap(response);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAlertRuleInput }) => {
      const response = await apiClient.patch<AlertRule | ApiResponse<AlertRule>>(
        `/alerts/rules/${id}`,
        data,
      );
      return unwrap(response);
    },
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
