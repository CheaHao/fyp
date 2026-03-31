'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import { Eye } from 'lucide-react';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useAuditLogs, useAuditLog } from '@/hooks/use-audit-logs';
import { formatLabel, describeAuditLog } from '@/lib/utils';
import type { AuditLog, AuditLogFilters } from '@/types';

const ENTITY_TYPES = [
  'product',
  'category',
  'supermarket',
  'store',
  'product_listing',
  'current_price',
  'price_history',
  'price_prediction',
  'aid_program',
  'aid_product_eligibility',
  'aid_supermarket_eligibility',
  'user',
  'ingestion',
  'approval_request',
];

export default function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading } = useAuditLogs({ ...filters, page, limit: 50 });
  const { data: selectedLog } = useAuditLog(selectedId ?? '');

  const logs = data?.data ?? [];

  function updateFilter(key: keyof AuditLogFilters, value: string | undefined) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  const columns: ColumnDef<AuditLog>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Time',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums">
          {format(new Date(row.original.createdAt), 'MMM dd HH:mm:ss')}
        </span>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action',
      cell: ({ row }) => <span className="text-xs">{formatLabel(row.original.action)}</span>,
    },
    {
      accessorKey: 'entityType',
      header: 'Description',
      cell: ({ row }) => <span className="text-sm">{describeAuditLog(row.original)}</span>,
    },
    {
      accessorKey: 'entityId',
      header: 'Entity ID',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.original.entityId ? `${row.original.entityId.slice(0, 8)}...` : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'userEmail',
      header: 'User',
      cell: ({ row }) => <span className="text-sm">{row.original.userEmail ?? '—'}</span>,
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSelectedId(row.original.auditLogId)}
          title="View details"
        >
          <Eye className="size-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" description="View all system activity logs" />

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label className="text-xs">Action</Label>
          <Input
            placeholder="e.g. create_product"
            className="w-44"
            value={filters.action ?? ''}
            onChange={(e) => updateFilter('action', e.target.value || undefined)}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Entity Type</Label>
          <Select
            value={filters.entityType ?? 'all'}
            onValueChange={(v: string | null) =>
              updateFilter('entityType', !v || v === 'all' ? undefined : v)
            }
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All entities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All entities</SelectItem>
              {ENTITY_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {formatLabel(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">User Email</Label>
          <Input
            placeholder="Filter by user"
            className="w-44"
            value={filters.userId ?? ''}
            onChange={(e) => updateFilter('userId', e.target.value || undefined)}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Start Date</Label>
          <Input
            type="date"
            className="w-40"
            value={filters.startDate ?? ''}
            onChange={(e) => updateFilter('startDate', e.target.value || undefined)}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">End Date</Label>
          <Input
            type="date"
            className="w-40"
            value={filters.endDate ?? ''}
            onChange={(e) => updateFilter('endDate', e.target.value || undefined)}
          />
        </div>

        {Object.values(filters).some(Boolean) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters({});
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={logs}
        isLoading={isLoading}
        pageIndex={page - 1}
        pageCount={Math.ceil((data?.total ?? 0) / (data?.limit ?? 50))}
        pageSize={data?.limit ?? 50}
        onPageChange={(p) => setPage(p + 1)}
      />

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Audit Log Entry</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time</span>
                <span>{format(new Date(selectedLog.createdAt), 'MMM dd, yyyy HH:mm:ss')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Action</span>
                <span>{formatLabel(selectedLog.action)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="shrink-0 text-muted-foreground">Description</span>
                <span className="text-right">{describeAuditLog(selectedLog)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Entity Type</span>
                <span className="text-muted-foreground">{formatLabel(selectedLog.entityType)}</span>
              </div>
              {selectedLog.entityId && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Entity ID</span>
                  <span className="font-mono text-xs">{selectedLog.entityId}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">User</span>
                <span>{selectedLog.userEmail ?? selectedLog.userId ?? '—'}</span>
              </div>
              {selectedLog.oldValue != null ? (
                <div>
                  <span className="text-muted-foreground">Previous Value</span>
                  <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap wrap-break-word rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(selectedLog.oldValue as object, null, 2)}
                  </pre>
                </div>
              ) : null}
              {selectedLog.newValue != null ? (
                <div>
                  <span className="text-muted-foreground">New Value</span>
                  <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap wrap-break-word rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(selectedLog.newValue as object, null, 2)}
                  </pre>
                </div>
              ) : null}
              {selectedLog.metadata != null ? (
                <div>
                  <span className="text-muted-foreground">Metadata</span>
                  <pre className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap wrap-break-word rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(selectedLog.metadata as object, null, 2)}
                  </pre>
                </div>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
