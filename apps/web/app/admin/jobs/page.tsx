'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import { Eye } from 'lucide-react';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useJobs, useJob } from '@/hooks/use-jobs';
import { formatDuration } from '@/lib/utils';
import type { JobRun } from '@/types';

// Filter options matching the PostgreSQL job_status enum.
// 'stopped' = job was superseded by a newer run (stale-run recovery).
const JOB_STATUSES = ['pending', 'running', 'completed', 'failed', 'stopped'];

export default function JobsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);

  const { data, isLoading } = useJobs({
    page,
    status: statusFilter && statusFilter !== 'all' ? statusFilter : undefined,
    jobType: jobTypeFilter && jobTypeFilter !== 'all' ? jobTypeFilter : undefined,
  });
  const jobs = data?.data ?? [];

  const { data: detailRes, isLoading: detailLoading, error: detailError } = useJob(detailId ?? '');
  const detail = detailRes?.data;

  const columns: ColumnDef<JobRun>[] = [
    {
      accessorKey: 'jobName',
      header: 'Job Name',
      cell: ({ row }) => <span className="font-medium">{row.original.jobName}</span>,
    },
    {
      accessorKey: 'jobType',
      header: 'Type',
      cell: ({ row }) => <StatusBadge status={row.original.jobType} />,
    },
    {
      accessorKey: 'triggerType',
      header: 'Trigger',
      cell: ({ row }) => <StatusBadge status={row.original.triggerType} />,
    },
    {
      accessorKey: 'queueName',
      header: 'Queue',
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'attemptNumber',
      header: 'Attempt',
      cell: ({ row }) => (
        <span className="text-muted-foreground">#{row.original.attemptNumber}</span>
      ),
    },
    {
      accessorKey: 'durationMs',
      header: 'Duration',
      cell: ({ row }) =>
        row.original.durationMs != null ? formatDuration(row.original.durationMs) : '—',
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => format(new Date(row.original.createdAt), 'MMM dd, HH:mm'),
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={() => setDetailId(row.original.jobRunId)}
        >
          <Eye className="size-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Jobs" description="Background job runs and history" />

      <div className="flex items-center gap-3">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? '')}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {JOB_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={jobTypeFilter} onValueChange={(v) => setJobTypeFilter(v ?? '')}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="scrape">scrape</SelectItem>
            <SelectItem value="seed">seed</SelectItem>
            <SelectItem value="forecast">forecast</SelectItem>
            <SelectItem value="import">import</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={jobs}
        isLoading={isLoading}
        pageIndex={page - 1}
        pageCount={Math.ceil((data?.total ?? 0) / (data?.limit ?? 20))}
        pageSize={data?.limit ?? 20}
        onPageChange={(p) => setPage(p + 1)}
      />

      {/* Job Detail Dialog */}
      <Dialog open={!!detailId} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Job Details</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : detail ? (
            <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Job Name</dt>
                <dd className="font-medium">{detail.jobName}</dd>
                <dt className="text-muted-foreground">Type</dt>
                <dd>
                  <StatusBadge status={detail.jobType} />
                </dd>
                <dt className="text-muted-foreground">Trigger</dt>
                <dd>
                  <StatusBadge status={detail.triggerType} />
                </dd>
                <dt className="text-muted-foreground">Queue</dt>
                <dd>{detail.queueName}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={detail.status} />
                </dd>
                <dt className="text-muted-foreground">Attempt</dt>
                <dd>#{detail.attemptNumber}</dd>
                <dt className="text-muted-foreground">Duration</dt>
                <dd>{detail.durationMs != null ? formatDuration(detail.durationMs) : '—'}</dd>
                <dt className="text-muted-foreground">Started</dt>
                <dd>
                  {detail.startedAt
                    ? format(new Date(detail.startedAt), 'MMM dd, yyyy HH:mm:ss')
                    : '—'}
                </dd>
                <dt className="text-muted-foreground">Finished</dt>
                <dd>
                  {detail.finishedAt
                    ? format(new Date(detail.finishedAt), 'MMM dd, yyyy HH:mm:ss')
                    : '—'}
                </dd>
                {detail.errorSummary && (
                  <>
                    <dt className="text-muted-foreground">Error</dt>
                    <dd className="col-span-1 text-red-600">{detail.errorSummary}</dd>
                  </>
                )}
              </dl>
              {detail.errorStack && (
                <div className="mt-4 space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Error Stack</p>
                  <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap break-all">
                    {detail.errorStack}
                  </pre>
                </div>
              )}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              {detailError ? detailError.message : 'Not found.'}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
