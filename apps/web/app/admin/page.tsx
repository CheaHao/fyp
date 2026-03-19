'use client';

import { useQuery } from '@tanstack/react-query';
import { GitCompare, Search, FileUp, Activity, Database, Server } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

import { apiClient } from '@/lib/api-client';
import { formatDuration, formatNumber } from '@/lib/utils';
import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { StatusBadge } from '@/components/admin/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  PaginatedResponse,
  OpendosmImport,
  OpendosmMapping,
  DiscoveredProduct,
  JobRun,
  HealthStatus,
  QueueHealth,
} from '@/types';

function useKpi() {
  const pendingMappings = useQuery({
    queryKey: ['kpi', 'pending-mappings'],
    queryFn: () =>
      apiClient.get<PaginatedResponse<OpendosmMapping>>(
        '/imports/opendosm/mappings?page=1&limit=1&status=pending_review',
      ),
  });
  const pendingDiscovered = useQuery({
    queryKey: ['kpi', 'pending-discovered'],
    queryFn: () =>
      apiClient.get<PaginatedResponse<DiscoveredProduct>>(
        '/discovered-products?page=1&limit=1&status=PENDING',
      ),
  });
  const pendingImports = useQuery({
    queryKey: ['kpi', 'pending-imports'],
    queryFn: () =>
      apiClient.get<PaginatedResponse<OpendosmImport>>('/imports?page=1&limit=1&status=pending'),
  });

  return { pendingMappings, pendingDiscovered, pendingImports };
}

function useRecentJobs() {
  return useQuery({
    queryKey: ['dashboard', 'recent-jobs'],
    queryFn: () => apiClient.get<PaginatedResponse<JobRun>>('/jobs?page=1&limit=5'),
    staleTime: 15_000,
  });
}

function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiClient.get<HealthStatus>('/health'),
    refetchInterval: 30_000,
  });
}

function useQueueHealth() {
  return useQuery({
    queryKey: ['queues'],
    queryFn: () => apiClient.get<{ queues: QueueHealth[] }>('/admin/queues'),
    refetchInterval: 10_000,
  });
}

export default function DashboardPage() {
  const kpi = useKpi();
  const recentJobs = useRecentJobs();
  const health = useHealth();
  const queues = useQueueHealth();

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Overview of the ValueTrack system" />

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Pending Mappings"
          value={formatNumber(kpi.pendingMappings.data?.total ?? 0)}
          icon={<GitCompare className="size-4" />}
          isLoading={kpi.pendingMappings.isLoading}
        />
        <StatCard
          title="Pending Discovered"
          value={formatNumber(kpi.pendingDiscovered.data?.total ?? 0)}
          icon={<Search className="size-4" />}
          isLoading={kpi.pendingDiscovered.isLoading}
        />
        <StatCard
          title="Pending Imports"
          value={formatNumber(kpi.pendingImports.data?.total ?? 0)}
          icon={<FileUp className="size-4" />}
          isLoading={kpi.pendingImports.isLoading}
        />
        <StatCard
          title="System Status"
          value={health.data?.status === 'ok' ? 'Healthy' : (health.data?.status ?? '—')}
          icon={<Activity className="size-4" />}
          isLoading={health.isLoading}
          description={
            health.data ? `Uptime: ${formatDuration(health.data.uptime * 1000)}` : undefined
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Queue Health */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Queue Health</CardTitle>
          </CardHeader>
          <CardContent>
            {queues.isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : queues.data?.queues?.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {queues.data.queues.map((q) => (
                  <div key={q.name} className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{q.name}</span>
                      <StatusBadge
                        status={q.failed > 0 ? 'failed' : q.waiting > 5 ? 'pending' : 'active'}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-xs text-muted-foreground">
                      <span>Wait: {q.waiting}</span>
                      <span>Active: {q.active}</span>
                      <span>Failed: {q.failed}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No queue data available.</p>
            )}
          </CardContent>
        </Card>

        {/* System Health */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Health</CardTitle>
          </CardHeader>
          <CardContent>
            {health.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : health.data ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <Database className="size-4 text-muted-foreground" />
                    <span className="text-sm">PostgreSQL</span>
                  </div>
                  <StatusBadge status={health.data.db ? 'active' : 'failed'} />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <Server className="size-4 text-muted-foreground" />
                    <span className="text-sm">Redis</span>
                  </div>
                  <StatusBadge status={health.data.redis ? 'active' : 'failed'} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Unable to fetch health status.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Job Runs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Job Runs</CardTitle>
        </CardHeader>
        <CardContent>
          {recentJobs.isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : recentJobs.data?.data?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Job Name</th>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Duration</th>
                    <th className="pb-2 font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {recentJobs.data.data.map((job) => (
                    <tr key={job.jobRunId} className="border-b last:border-0">
                      <td className="py-2 font-medium">{job.jobName}</td>
                      <td className="py-2">
                        <StatusBadge status={job.jobType} />
                      </td>
                      <td className="py-2">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {job.durationMs ? formatDuration(job.durationMs) : '—'}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {job.createdAt
                          ? formatDistanceToNow(new Date(job.createdAt), {
                              addSuffix: true,
                            })
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No recent jobs.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
