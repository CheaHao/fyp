import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST } from '@/lib/constants';
import type { PaginatedResponse, AuditLog, AuditLogFilters } from '@/types';

const keys = {
  all: ['audit-logs'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
};

export function useAuditLogs(filters: AuditLogFilters = {}) {
  const { page = 1, limit = 50, ...rest } = filters;
  const params: Record<string, string | number> = { page, limit };
  for (const [key, value] of Object.entries(rest)) {
    if (value) params[key] = value;
  }

  return useQuery({
    queryKey: keys.list({ page, limit, ...rest }),
    queryFn: () => apiClient.get<PaginatedResponse<AuditLog>>('/audit-logs', { params }),
    staleTime: STALE_TIME_LIST,
  });
}

export function useAuditLog(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<AuditLog>(`/audit-logs/${id}`),
    enabled: !!id,
  });
}
