'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  GitCompare,
  Search,
  FileUp,
  Activity,
  Database,
  Server,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

import { apiClient } from '@/lib/api-client';
import { formatDuration, formatNumber } from '@/lib/utils';
import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { StatusBadge } from '@/components/admin/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useQueueStats } from '@/hooks/use-jobs';
import type {
  PaginatedResponse,
  OpendosmImport,
  OpendosmMapping,
  DiscoveredProduct,
  JobRun,
  HealthStatus,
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

export default function DashboardPage() {
  const kpi = useKpi();
  const recentJobs = useRecentJobs();
  const health = useHealth();
  const { data: statsData, isLoading: queuesLoading } = useQueueStats('24h');

  const queueCards = useMemo(() => {
    if (!statsData?.perQueue) return [];
    const map = new Map<
      string,
      { name: string; completed: number; failed: number; running: number; total: number }
    >();
    for (const row of statsData.perQueue) {
      if (!map.has(row.queueName)) {
        map.set(row.queueName, {
          name: row.queueName,
          completed: 0,
          failed: 0,
          running: 0,
          total: 0,
        });
      }
      const q = map.get(row.queueName)!;
      q.total += row.count;
      if (row.status === 'completed') q.completed += row.count;
      else if (row.status === 'failed') q.failed += row.count;
      else if (row.status === 'running') q.running += row.count;
    }
    for (const name of ['import', 'ingestion', 'alert', 'forecast']) {
      if (!map.has(name)) {
        map.set(name, { name, completed: 0, failed: 0, running: 0, total: 0 });
      }
    }
    return Array.from(map.values());
  }, [statsData?.perQueue]);

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Overview of the ValueTrack system" />

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Pending OpenDOSM Mappings"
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
        {/* Queue Health (Last 24 hours) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Queue Health
              <span className="ml-2 text-xs font-normal text-muted-foreground">Last 24 hours</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {queuesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : queueCards.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {queueCards.map((q) => (
                  <div key={q.name} className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{q.name}</span>
                      <StatusBadge
                        status={
                          q.failed > 0
                            ? 'failed'
                            : q.running > 0
                              ? 'running'
                              : q.total > 0
                                ? 'completed'
                                : 'pending'
                        }
                      />
                    </div>
                    {q.total > 0 && (
                      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                        {q.completed > 0 && (
                          <div
                            className="bg-green-500"
                            style={{ width: `${(q.completed / q.total) * 100}%` }}
                          />
                        )}
                        {q.running > 0 && (
                          <div
                            className="bg-blue-500"
                            style={{ width: `${(q.running / q.total) * 100}%` }}
                          />
                        )}
                        {q.failed > 0 && (
                          <div
                            className="bg-red-500"
                            style={{ width: `${(q.failed / q.total) * 100}%` }}
                          />
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="size-3 text-green-500" />
                        {q.completed}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="size-3 text-blue-500" />
                        {q.running}
                      </span>
                      <span className="flex items-center gap-1">
                        <XCircle className="size-3 text-red-500" />
                        {q.failed}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No job data in the last 24 hours.</p>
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
