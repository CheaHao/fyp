'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import { Eye, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useApprovals, useApproval, useReviewApproval } from '@/hooks/use-approvals';
import { useAuth } from '@/components/providers/auth-provider';
import { formatLabel, extractNameFromValue } from '@/lib/utils';
import type { ApprovalRequest } from '@/types';

export default function ApprovalsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<'approved' | 'rejected'>('approved');
  const [reviewNote, setReviewNote] = useState('');

  const { isManager } = useAuth();
  const { data, isLoading } = useApprovals({ page, status: statusFilter });
  const { data: selectedRequest } = useApproval(selectedId ?? '');
  const reviewApproval = useReviewApproval();

  const requests = data?.data ?? [];

  function openReviewDialog(request: ApprovalRequest) {
    setSelectedId(request.requestId);
    setReviewStatus('approved');
    setReviewNote('');
    setReviewOpen(true);
  }

  async function handleReview() {
    if (!selectedId) return;
    try {
      await reviewApproval.mutateAsync({
        id: selectedId,
        data: { status: reviewStatus, reviewNote: reviewNote || undefined },
      });
      toast.success(`Request ${reviewStatus}`);
      setReviewOpen(false);
      setSelectedId(null);
    } catch {
      toast.error('Failed to review request');
    }
  }

  const columns: ColumnDef<ApprovalRequest>[] = [
    {
      accessorKey: 'requestType',
      header: 'Type',
      cell: ({ row }) => <span className="text-xs">{formatLabel(row.original.requestType)}</span>,
    },
    {
      accessorKey: 'entityType',
      header: 'Entity',
      cell: ({ row }) => {
        const name = extractNameFromValue(row.original.payload);
        return (
          <span className="text-sm">
            {formatLabel(row.original.entityType)}
            {name ? `: ${name}` : ''}
          </span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'requesterEmail',
      header: 'Requested By',
      cell: ({ row }) => (
        <span className="text-sm">{row.original.requesterEmail ?? row.original.requestedBy}</span>
      ),
    },
    {
      accessorKey: 'requestedAt',
      header: 'Created',
      cell: ({ row }) => format(new Date(row.original.requestedAt), 'MMM dd, yyyy HH:mm'),
    },
    {
      accessorKey: 'reviewerEmail',
      header: 'Reviewed By',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.reviewerEmail ?? row.original.reviewedBy ?? '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const req = row.original;
        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSelectedId(req.requestId)}
              title="View details"
            >
              <Eye className="size-4" />
            </Button>
            {isManager && req.status === 'pending' && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-green-600 hover:text-green-700"
                  onClick={() => {
                    setSelectedId(req.requestId);
                    setReviewStatus('approved');
                    setReviewNote('');
                    setReviewOpen(true);
                  }}
                  title="Approve"
                >
                  <CheckCircle2 className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-red-600 hover:text-red-700"
                  onClick={() => {
                    setSelectedId(req.requestId);
                    setReviewStatus('rejected');
                    setReviewNote('');
                    setReviewOpen(true);
                  }}
                  title="Reject"
                >
                  <XCircle className="size-4" />
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Requests"
        description="Review and manage pending approval requests"
      />

      <div className="flex items-center gap-4">
        <div className="w-48">
          <Select
            value={statusFilter ?? 'all'}
            onValueChange={(v: string | null) => {
              setStatusFilter(!v || v === 'all' ? undefined : v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

      <DataTable
        columns={columns}
        data={requests}
        isLoading={isLoading}
        pageIndex={page - 1}
        pageCount={Math.ceil((data?.total ?? 0) / (data?.limit ?? 20))}
        pageSize={data?.limit ?? 20}
        onPageChange={(p) => setPage(p + 1)}
      />

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedId && !reviewOpen}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Approval Request</DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span>{formatLabel(selectedRequest.requestType)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Entity</span>
                <span>
                  {formatLabel(selectedRequest.entityType)}
                  {(() => {
                    const name = extractNameFromValue(selectedRequest.payload);
                    return name ? `: ${name}` : '';
                  })()}
                </span>
              </div>
              {selectedRequest.entityId && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Entity ID</span>
                  <span className="font-mono text-xs">{selectedRequest.entityId}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requested By</span>
                <span>{selectedRequest.requesterEmail ?? selectedRequest.requestedBy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <StatusBadge status={selectedRequest.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requested</span>
                <span>{format(new Date(selectedRequest.requestedAt), 'MMM dd, yyyy HH:mm')}</span>
              </div>
              {selectedRequest.reviewedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reviewed</span>
                  <span>{format(new Date(selectedRequest.reviewedAt), 'MMM dd, yyyy HH:mm')}</span>
                </div>
              )}
              {selectedRequest.reviewNote && (
                <div>
                  <span className="text-muted-foreground">Review Note</span>
                  <p className="mt-1 rounded-md bg-muted p-2">{selectedRequest.reviewNote}</p>
                </div>
              )}
              {selectedRequest.payload != null ? (
                <div>
                  <span className="text-muted-foreground">Payload</span>
                  <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(selectedRequest.payload as object, null, 2)}
                  </pre>
                </div>
              ) : null}
              {isManager && selectedRequest.status === 'pending' && (
                <DialogFooter className="pt-2">
                  <Button variant="outline" onClick={() => openReviewDialog(selectedRequest)}>
                    Review
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Decision</Label>
              <Select
                value={reviewStatus}
                onValueChange={(v) => setReviewStatus(v as 'approved' | 'rejected')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Approve</SelectItem>
                  <SelectItem value="rejected">Reject</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Note (optional)</Label>
              <Textarea
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add a note..."
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReviewOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleReview}
                disabled={reviewApproval.isPending}
                variant={reviewStatus === 'rejected' ? 'destructive' : 'default'}
              >
                {reviewApproval.isPending
                  ? 'Submitting...'
                  : reviewStatus === 'approved'
                    ? 'Approve'
                    : 'Reject'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
