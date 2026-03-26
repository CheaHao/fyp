'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
  Timer,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useQueues, useQueueStats } from '@/hooks/use-jobs';
import { formatNumber } from '@/lib/utils';

export default function QueuesPage() {
  const { dataUpdatedAt, isFetching } = useQueues();

  const [period, setPeriod] = useState('7d');
  const { data: statsData, isLoading } = useQueueStats(period);

  const chartData = useMemo(() => {
    if (!statsData?.timeSeries) return [];
    const bucketMap = new Map<string, Record<string, number>>();
    for (const row of statsData.timeSeries) {
      const existing = bucketMap.get(row.bucket) || {};
      existing[row.queueName] = (existing[row.queueName] || 0) + row.count;
      bucketMap.set(row.bucket, existing);
    }
    return Array.from(bucketMap.entries()).map(([bucket, queues]) => ({
      bucket:
        period === '24h' ? format(new Date(bucket), 'HH:mm') : format(new Date(bucket), 'MMM dd'),
      ...queues,
    }));
  }, [statsData?.timeSeries, period]);

  const perQueueCards = useMemo(() => {
    if (!statsData?.perQueue) return [];
    const map = new Map<
      string,
      {
        name: string;
        pending: number;
        running: number;
        completed: number;
        failed: number;
        stopped: number;
      }
    >();
    for (const row of statsData.perQueue) {
      if (!map.has(row.queueName)) {
        map.set(row.queueName, {
          name: row.queueName,
          pending: 0,
          running: 0,
          completed: 0,
          failed: 0,
          stopped: 0,
        });
      }
      const q = map.get(row.queueName)!;
      if (row.status === 'pending') q.pending += row.count;
      else if (row.status === 'running') q.running += row.count;
      else if (row.status === 'completed') q.completed += row.count;
      else if (row.status === 'failed') q.failed += row.count;
      else if (row.status === 'stopped') q.stopped += row.count;
    }
    for (const name of ['import', 'ingestion', 'alert', 'forecast']) {
      if (!map.has(name)) {
        map.set(name, { name, pending: 0, running: 0, completed: 0, failed: 0, stopped: 0 });
      }
    }
    return Array.from(map.values());
  }, [statsData?.perQueue]);

  const totals = useMemo(() => {
    const t = { pending: 0, running: 0, completed: 0, failed: 0, stopped: 0, total: 0 };
    for (const q of perQueueCards) {
      t.pending += q.pending;
      t.running += q.running;
      t.completed += q.completed;
      t.failed += q.failed;
      t.stopped += q.stopped;
    }
    t.total = t.pending + t.running + t.completed + t.failed + t.stopped;
    return t;
  }, [perQueueCards]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queues"
        description="Queue health and job statistics"
        actions={
          <div className="flex items-center gap-3">
            <Select value={period} onValueChange={(v) => v != null && setPeriod(v)}>
              <SelectTrigger className="w-44 h-9 border-primary/40 bg-primary/5 font-medium text-sm shadow-sm">
                <Clock className="size-3.5 mr-1.5 text-primary" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">Last 24 hours</SelectItem>
                <SelectItem value="3d">Last 3 days</SelectItem>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className={`size-3 ${isFetching ? 'animate-spin' : ''}`} />
              {dataUpdatedAt
                ? `Updated ${formatDistanceToNow(dataUpdatedAt, { addSuffix: true })}`
                : 'Loading…'}
            </div>
          </div>
        }
      />

      {/* Aggregate Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total"
          value={formatNumber(totals.total)}
          icon={<Activity className="size-4" />}
          isLoading={isLoading}
        />
        <StatCard
          title="Running"
          value={formatNumber(totals.running)}
          icon={<Activity className="size-4" />}
          isLoading={isLoading}
        />
        <StatCard
          title="Completed"
          value={formatNumber(totals.completed)}
          icon={<CheckCircle2 className="size-4" />}
          isLoading={isLoading}
        />
        <StatCard
          title="Failed"
          value={formatNumber(totals.failed)}
          icon={<XCircle className="size-4" />}
          isLoading={isLoading}
        />
        <StatCard
          title="Stopped"
          value={formatNumber(totals.stopped)}
          icon={<Timer className="size-4" />}
          isLoading={isLoading}
        />
      </div>

      {/* Job Volume Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Job Volume Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <RechartsTooltip />
                  <Legend />
                  <Bar dataKey="import" fill="#6366f1" stackId="a" />
                  <Bar dataKey="ingestion" fill="#22c55e" stackId="a" />
                  <Bar dataKey="forecast" fill="#f59e0b" stackId="a" />
                  <Bar dataKey="alert" fill="#3b82f6" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Failures */}
      {statsData?.recentFailures && statsData.recentFailures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Failures</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {statsData.recentFailures.map((f, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 text-sm border-b pb-2 last:border-b-0"
                >
                  <Badge variant="outline" className="shrink-0">
                    {f.queueName}
                  </Badge>
                  <span className="text-muted-foreground truncate">
                    {f.errorSummary || 'No details'}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground ml-auto">
                    {format(new Date(f.createdAt), 'MMM dd HH:mm')}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Per-Queue Cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : perQueueCards.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {perQueueCards.map((q) => {
            const total = q.pending + q.running + q.completed + q.failed + q.stopped;
            return (
              <Card key={q.name}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    {q.name}
                    {q.running > 0 && (
                      <Badge variant="default" className="bg-blue-600">
                        {q.running} running
                      </Badge>
                    )}
                    {q.failed > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <Link href={`/admin/jobs?status=failed&queue=${q.name}`}>
                              <Badge
                                variant="destructive"
                                className="cursor-pointer hover:opacity-80"
                              >
                                {q.failed} failed
                              </Badge>
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Click to view failed jobs in Jobs page</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {total > 0 && (
                    <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                      {q.completed > 0 && (
                        <div
                          className="bg-green-500"
                          style={{ width: `${(q.completed / total) * 100}%` }}
                        />
                      )}
                      {q.running > 0 && (
                        <div
                          className="bg-blue-500"
                          style={{ width: `${(q.running / total) * 100}%` }}
                        />
                      )}
                      {q.pending > 0 && (
                        <div
                          className="bg-yellow-500"
                          style={{ width: `${(q.pending / total) * 100}%` }}
                        />
                      )}
                      {q.stopped > 0 && (
                        <div
                          className="bg-orange-500"
                          style={{ width: `${(q.stopped / total) * 100}%` }}
                        />
                      )}
                      {q.failed > 0 && (
                        <div
                          className="bg-red-500"
                          style={{ width: `${(q.failed / total) * 100}%` }}
                        />
                      )}
                    </div>
                  )}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Pending</dt>
                    <dd className="font-medium">{formatNumber(q.pending)}</dd>
                    <dt className="text-muted-foreground">Running</dt>
                    <dd className="font-medium">{formatNumber(q.running)}</dd>
                    <dt className="text-muted-foreground">Completed</dt>
                    <dd className="font-medium">{formatNumber(q.completed)}</dd>
                    <dt className="text-muted-foreground">Failed</dt>
                    <dd className="font-medium text-red-600">
                      {q.failed > 0 ? (
                        <Link
                          href={`/admin/jobs?status=failed&queue=${q.name}`}
                          className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
                        >
                          {formatNumber(q.failed)}
                          <ExternalLink className="size-3" />
                        </Link>
                      ) : (
                        formatNumber(q.failed)
                      )}
                    </dd>
                    <dt className="text-muted-foreground">Stopped</dt>
                    <dd className="font-medium">{formatNumber(q.stopped)}</dd>
                  </dl>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No queues found.</p>
      )}
    </div>
  );
}
