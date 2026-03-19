import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, ApiResponse, JobRun, QueueHealth, PaginatedParams } from '@/types';

// ── Jobs ──

const jobKeys = {
  all: ['jobs'] as const,
  lists: () => [...jobKeys.all, 'list'] as const,
  list: (
    params: PaginatedParams & {
      status?: string;
      jobType?: string;
      triggerType?: string;
    },
  ) => [...jobKeys.lists(), params] as const,
  detail: (id: string) => [...jobKeys.all, 'detail', id] as const,
};

export function useJobs(
  params: PaginatedParams & {
    status?: string;
    jobType?: string;
    triggerType?: string;
  } = {},
) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, status, jobType, triggerType } = params;
  return useQuery({
    queryKey: jobKeys.list({ page, limit, status, jobType, triggerType }),
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) sp.set('status', status);
      if (jobType) sp.set('jobType', jobType);
      if (triggerType) sp.set('triggerType', triggerType);
      return apiClient.get<PaginatedResponse<JobRun>>(`/jobs?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<JobRun>>(`/jobs/${id}`),
    enabled: !!id,
  });
}

// ── Queues ──

const queueKeys = {
  all: ['queues'] as const,
};

export function useQueues() {
  return useQuery({
    queryKey: queueKeys.all,
    queryFn: () => apiClient.get<{ queues: QueueHealth[] }>('/admin/queues'),
    refetchInterval: 10_000,
  });
}
