'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Check, X, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useMappings, useUpdateMapping } from '@/hooks/use-imports';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { OpendosmMapping } from '@/types';

export default function MappingsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterStatus, setFilterStatus] = useState('pending_review');
  const [reviewMapping, setReviewMapping] = useState<OpendosmMapping | null>(null);
  const [adminNotes, setAdminNotes] = useState('');

  const { data, isLoading } = useMappings({
    page,
    limit: pageSize,
    status: filterStatus,
  });
  const updateMutation = useUpdateMapping();

  async function handleApprove(mapping: OpendosmMapping) {
    await updateMutation.mutateAsync({
      id: mapping.mappingId,
      data: { status: 'approved' },
    });
    toast.success('Mapping approved');
  }

  async function handleReject() {
    if (!reviewMapping) return;
    await updateMutation.mutateAsync({
      id: reviewMapping.mappingId,
      data: { status: 'rejected', adminNotes: adminNotes || undefined },
    });
    toast.success('Mapping rejected');
    setReviewMapping(null);
    setAdminNotes('');
  }

  const columns: ColumnDef<OpendosmMapping>[] = [
    {
      accessorKey: 'itemCode',
      header: 'Item Code',
      cell: ({ row }) => <code className="text-xs">{row.original.itemCode}</code>,
    },
    {
      accessorKey: 'itemName',
      header: 'OpenDOSM Item',
      cell: ({ row }) => (
        <span className="max-w-xs truncate text-sm">{row.original.itemName ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'productName',
      header: 'Matched Product',
      cell: ({ row }) => (
        <span className="max-w-xs truncate text-sm">{row.original.productName ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'confidence',
      header: 'Confidence',
      cell: ({ row }) => {
        const c = row.original.confidence;
        if (c == null) return '—';
        return <span className="text-sm">{(c * 100).toFixed(0)}%</span>;
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {formatDistanceToNow(new Date(row.original.createdAt), {
            addSuffix: true,
          })}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const m = row.original;
        if (m.status !== 'pending_review') return null;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-green-600 hover:text-green-700"
              onClick={() => handleApprove(m)}
              disabled={updateMutation.isPending}
              title="Approve"
            >
              <Check className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-red-600 hover:text-red-700"
              onClick={() => {
                setReviewMapping(m);
                setAdminNotes('');
              }}
              title="Reject"
            >
              <X className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader title="OpenDOSM Mappings" description="Review product-to-canonical mappings" />

      <div className="flex items-center gap-3">
        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v ?? '')}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending_review">
              <Clock className="mr-2 inline size-3" />
              Pending Review
            </SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="auto_matched">Auto-Matched</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        pageCount={totalPages}
        pageIndex={page - 1}
        pageSize={pageSize}
        onPageChange={(p) => setPage(p + 1)}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        isLoading={isLoading}
        emptyMessage="No mappings found."
      />

      {/* Rejection Notes Dialog */}
      <Dialog
        open={reviewMapping !== null}
        onOpenChange={(open) => {
          if (!open) setReviewMapping(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Mapping</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Item: <code>{reviewMapping?.itemName ?? reviewMapping?.itemCode}</code>
            </p>
            <div className="space-y-2">
              <Label htmlFor="notes">Admin Notes (optional)</Label>
              <Textarea
                id="notes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Reason for rejection…"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewMapping(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={updateMutation.isPending}
              >
                Reject
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
