import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  AlertRule,
  AlertEvent,
  CreateAlertRuleInput,
  PaginatedParams,
} from '@/types';

const keys = {
  all: ['alerts'] as const,
  rules: () => [...keys.all, 'rules'] as const,
  ruleList: (params: PaginatedParams) => [...keys.rules(), 'list', params] as const,
  ruleDetail: (id: string) => [...keys.rules(), 'detail', id] as const,
  events: (ruleId: string, params: PaginatedParams) =>
    [...keys.all, 'events', ruleId, params] as const,
};

export function useAlertRules(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.ruleList({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AlertRule>>(`/alerts/rules?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useAlertRule(id: string) {
  return useQuery({
    queryKey: keys.ruleDetail(id),
    queryFn: () => apiClient.get<AlertRule>(`/alerts/rules/${id}`),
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
    mutationFn: (data: CreateAlertRuleInput) => apiClient.post<AlertRule>('/alerts/rules', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.rules() }),
  });
}

export function useUpdateAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<CreateAlertRuleInput> & { isActive?: boolean };
    }) => apiClient.patch<AlertRule>(`/alerts/rules/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.rules() });
      qc.invalidateQueries({ queryKey: keys.ruleDetail(id) });
    },
  });
}

export function useDeleteAlertRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/alerts/rules/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.rules() }),
  });
}
