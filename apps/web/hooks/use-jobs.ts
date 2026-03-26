import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, JobRun, JobLog, QueueHealth, PaginatedParams } from '@/types';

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
  logs: (id: string) => [...jobKeys.all, 'logs', id] as const,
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
    queryFn: () => apiClient.get<JobRun>(`/jobs/${id}`),
    enabled: !!id,
  });
}

export function useJobLogs(id: string, enabled: boolean) {
  return useQuery({
    queryKey: jobKeys.logs(id),
    queryFn: () => apiClient.get<JobLog[]>(`/jobs/${id}/logs`),
    enabled: !!id && enabled,
    refetchInterval: enabled ? 2000 : false,
  });
}

export function useStopJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobRunId: string) => apiClient.post<{ message: string }>(`/jobs/${jobRunId}/stop`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.all });
    },
  });
}

// ── Queues ──

const queueKeys = {
  all: ['queues'] as const,
  stats: (period: string) => ['queues', 'stats', period] as const,
};

export function useQueues() {
  return useQuery({
    queryKey: queueKeys.all,
    queryFn: () => apiClient.get<{ queues: QueueHealth[] }>('/admin/queues'),
    refetchInterval: 10_000,
  });
}

export function useQueueStats(period: string) {
  return useQuery({
    queryKey: queueKeys.stats(period),
    queryFn: () =>
      apiClient.get<{
        perQueue: { queueName: string; status: string; count: number }[];
        timeSeries: { bucket: string; queueName: string; count: number }[];
        recentFailures: { queueName: string; errorSummary: string | null; createdAt: string }[];
      }>(`/admin/queues/stats?period=${period}`),
    staleTime: 30_000,
  });
}
