'use client';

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
import { formatDistanceToNow } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useQueues } from '@/hooks/use-jobs';
import { formatNumber } from '@/lib/utils';
import type { QueueHealth } from '@/types';

export default function QueuesPage() {
  const { data, isLoading, dataUpdatedAt, isFetching } = useQueues();
  const queues: QueueHealth[] = data?.queues ?? [];

  const totals = queues.reduce(
    (acc, q) => ({
      waiting: acc.waiting + q.waiting,
      active: acc.active + q.active,
      completed: acc.completed + q.completed,
      failed: acc.failed + q.failed,
      delayed: acc.delayed + q.delayed,
    }),
    { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Queues"
        description="Real-time queue health — refreshes every 10 seconds"
        actions={
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <RefreshCw className={`size-3 ${isFetching ? 'animate-spin' : ''}`} />
            {dataUpdatedAt
              ? `Updated ${formatDistanceToNow(dataUpdatedAt, { addSuffix: true })}`
              : 'Loading…'}
          </div>
        }
      />

      {/* Aggregate Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Waiting"
          value={formatNumber(totals.waiting)}
          icon={<Clock className="size-4" />}
          isLoading={isLoading}
        />
        <StatCard
          title="Active"
          value={formatNumber(totals.active)}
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
          title="Delayed"
          value={formatNumber(totals.delayed)}
          icon={<Timer className="size-4" />}
          isLoading={isLoading}
        />
      </div>

      {/* Per-Queue Cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : queues.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {queues.map((q) => {
            const total = q.waiting + q.active + q.completed + q.failed + q.delayed;
            return (
              <Card key={q.name}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    {q.name}
                    {q.active > 0 && (
                      <Badge variant="default" className="bg-blue-600">
                        {q.active} active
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
                      {q.active > 0 && (
                        <div
                          className="bg-blue-500"
                          style={{ width: `${(q.active / total) * 100}%` }}
                        />
                      )}
                      {q.waiting > 0 && (
                        <div
                          className="bg-yellow-500"
                          style={{ width: `${(q.waiting / total) * 100}%` }}
                        />
                      )}
                      {q.delayed > 0 && (
                        <div
                          className="bg-orange-500"
                          style={{ width: `${(q.delayed / total) * 100}%` }}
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
                    <dt className="text-muted-foreground">Waiting</dt>
                    <dd className="font-medium">{formatNumber(q.waiting)}</dd>
                    <dt className="text-muted-foreground">Active</dt>
                    <dd className="font-medium">{formatNumber(q.active)}</dd>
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
                    <dt className="text-muted-foreground">Delayed</dt>
                    <dd className="font-medium">{formatNumber(q.delayed)}</dd>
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
