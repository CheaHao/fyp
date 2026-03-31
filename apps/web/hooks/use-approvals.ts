import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST } from '@/lib/constants';
import type { PaginatedResponse, ApprovalRequest, ReviewApprovalInput } from '@/types';

const keys = {
  all: ['approvals'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  pendingCheck: (entityType: string, entityId: string) =>
    [...keys.all, 'pending-check', entityType, entityId] as const,
};

export function useApprovals(params: { status?: string; page?: number; limit?: number } = {}) {
  const { page = 1, limit = 20, status } = params;
  return useQuery({
    queryKey: keys.list({ page, limit, status }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<ApprovalRequest>>('/approvals', {
        params: { page, limit, ...(status && { status }) },
      }),
    staleTime: STALE_TIME_LIST,
  });
}

export function useApproval(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<ApprovalRequest>(`/approvals/${id}`),
    enabled: !!id,
  });
}

export function usePendingApproval(entityType: string, entityId: string, enabled = true) {
  return useQuery({
    queryKey: keys.pendingCheck(entityType, entityId),
    queryFn: () =>
      apiClient.get<{ hasPending: boolean; requestId: string | null }>(
        '/approvals/pending-check',
        { params: { entityType, entityId } },
      ),
    enabled: enabled && !!entityType && !!entityId,
    staleTime: STALE_TIME_LIST,
  });
}

export function useReviewApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ReviewApprovalInput }) =>
      apiClient.post<ApprovalRequest>(`/approvals/${id}/review`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}
