'use client';

import { Activity, Clock, CheckCircle2, XCircle, Timer } from 'lucide-react';

import { PageHeader } from '@/components/admin/page-header';
import { StatCard } from '@/components/admin/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useQueues } from '@/hooks/use-jobs';
import { formatNumber } from '@/lib/utils';
import type { QueueHealth } from '@/types';

export default function QueuesPage() {
  const { data, isLoading } = useQueues();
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
          {queues.map((q) => (
            <Card key={q.name}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  {q.name}
                  {q.failed > 0 && <Badge variant="destructive">{q.failed} failed</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Waiting</dt>
                  <dd className="font-medium">{formatNumber(q.waiting)}</dd>
                  <dt className="text-muted-foreground">Active</dt>
                  <dd className="font-medium">{formatNumber(q.active)}</dd>
                  <dt className="text-muted-foreground">Completed</dt>
                  <dd className="font-medium">{formatNumber(q.completed)}</dd>
                  <dt className="text-muted-foreground">Failed</dt>
                  <dd className="font-medium text-red-600">{formatNumber(q.failed)}</dd>
                  <dt className="text-muted-foreground">Delayed</dt>
                  <dd className="font-medium">{formatNumber(q.delayed)}</dd>
                </dl>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No queues found.</p>
      )}
    </div>
  );
}
