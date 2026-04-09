'use client';

import { useState, useRef } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Upload, Trash2, FileSpreadsheet, MoreHorizontal, Play } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useImports,
  useUploadLookupItem,
  useUploadPricecatcher,
  useDeleteImport,
  useTriggerPipeline,
} from '@/hooks/use-imports';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { OpendosmImport } from '@/types';

export default function ImportsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterStatus, setFilterStatus] = useState('');
  const [uploadType, setUploadType] = useState<'lookup-item' | 'pricecatcher' | null>(null);
  const [datasetVersion, setDatasetVersion] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useImports({
    page,
    limit: pageSize,
    status: filterStatus || undefined,
  });
  const uploadLookup = useUploadLookupItem();
  const uploadPc = useUploadPricecatcher();
  const deleteMutation = useDeleteImport();
  const triggerPipeline = useTriggerPipeline();

  async function handleRunPipeline() {
    try {
      const result = await triggerPipeline.mutateAsync();
      toast.success(`Pipeline started — matching then importing ${result.filesQueued} file(s)`);
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to start pipeline');
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (uploadType === 'lookup-item') {
        await uploadLookup.mutateAsync(file);
        toast.success('Lookup item file uploaded');
      } else if (uploadType === 'pricecatcher') {
        await uploadPc.mutateAsync({
          file,
          datasetVersion: datasetVersion || undefined,
        });
        toast.success('Pricecatcher file uploaded');
      }
    } catch {
      toast.error('Upload failed');
    }
    setUploadType(null);
    setDatasetVersion('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success('Import deleted'),
      onError: () => toast.error('Failed to delete import'),
    });
  }

  const columns: ColumnDef<OpendosmImport>[] = [
    {
      accessorKey: 'fileName',
      header: 'File',
      cell: ({ row }) => <span className="font-medium">{row.original.fileName}</span>,
    },
    {
      accessorKey: 'datasetVersion',
      header: 'Version',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.datasetVersion ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: 'rows',
      header: 'Rows',
      cell: ({ row }) => {
        const i = row.original;
        return (
          <span className="text-muted-foreground text-sm">
            {i.rowsLoaded ?? 0} / {i.rowsRead ?? 0}
            {i.rowsRejected ? ` (${i.rowsRejected} rejected)` : ''}
            {i.rowsSkipped ? ` (${i.rowsSkipped} skipped)` : ''}
          </span>
        );
      },
    },
    {
      accessorKey: 'uploadedAt',
      header: 'Uploaded',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {formatDistanceToNow(new Date(row.original.uploadedAt), {
            addSuffix: true,
          })}
        </span>
      ),
    },
    {
      accessorKey: 'errorSummary',
      header: 'Error',
      cell: ({ row }) => {
        const err = row.original.errorSummary;
        if (!err) return null;
        return <span className="text-destructive max-w-xs truncate text-xs">{err}</span>;
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <ConfirmDialog
                trigger={
                  <DropdownMenuItem>
                    <Trash2 className="mr-2 size-4" />
                    Delete
                  </DropdownMenuItem>
                }
                description="This will permanently delete this import record."
                onConfirm={() => handleDelete(row.original.opendosmImportId)}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Imports"
        description="Upload and manage OpenDOSM data imports"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setUploadType('lookup-item')}>
              <FileSpreadsheet className="mr-2 size-4" />
              Upload Lookup Item
            </Button>
            <Button variant="outline" onClick={() => setUploadType('pricecatcher')}>
              <Upload className="mr-2 size-4" />
              Upload Pricecatcher
            </Button>
            <Button onClick={handleRunPipeline} disabled={triggerPipeline.isPending}>
              <Play className="mr-2 size-4" />
              {triggerPipeline.isPending ? 'Starting…' : 'Run Pipeline'}
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-3">
        <Select
          value={filterStatus}
          onValueChange={(v) => {
            setFilterStatus(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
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
        emptyMessage="No imports found."
      />

      {/* Upload Dialog */}
      <Dialog
        open={uploadType !== null}
        onOpenChange={(open) => {
          if (!open) {
            setUploadType(null);
            setDatasetVersion('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Upload {uploadType === 'lookup-item' ? 'Lookup Item' : 'Pricecatcher'} File
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {uploadType === 'pricecatcher' && (
              <div className="space-y-2">
                <Label htmlFor="datasetVersion">Dataset Version (optional)</Label>
                <Input
                  id="datasetVersion"
                  value={datasetVersion}
                  onChange={(e) => setDatasetVersion(e.target.value)}
                  placeholder="e.g. 2024-01"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="file">Parquet File</Label>
              <Input
                ref={fileInputRef}
                id="file"
                type="file"
                accept=".parquet"
                onChange={handleFileUpload}
                disabled={uploadLookup.isPending || uploadPc.isPending}
              />
            </div>
            {(uploadLookup.isPending || uploadPc.isPending) && (
              <p className="text-muted-foreground text-sm">Uploading…</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
