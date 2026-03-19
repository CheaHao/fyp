'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Check, X, Link2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useDiscoveredProducts,
  useUpdateDiscoveredProductStatus,
  useConvertDiscoveredProduct,
  useLinkDiscoveredProduct,
} from '@/hooks/use-discovered-products';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { DiscoveredProduct } from '@/types';

export default function DiscoveredProductsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterStatus, setFilterStatus] = useState('PENDING');
  const [linkDialogItem, setLinkDialogItem] = useState<DiscoveredProduct | null>(null);
  const [linkProductId, setLinkProductId] = useState('');

  const { data, isLoading } = useDiscoveredProducts({
    page,
    limit: pageSize,
    status: filterStatus || undefined,
  });
  const updateStatus = useUpdateDiscoveredProductStatus();
  const convertMutation = useConvertDiscoveredProduct();
  const linkMutation = useLinkDiscoveredProduct();

  async function handleConvert(item: DiscoveredProduct) {
    try {
      await convertMutation.mutateAsync({ id: item.discoveredProductId, data: {} });
      toast.success(`"${item.name}" converted to product`);
    } catch {
      toast.error('Failed to convert');
    }
  }

  async function handleDismiss(item: DiscoveredProduct) {
    try {
      await updateStatus.mutateAsync({
        id: item.discoveredProductId,
        status: 'DISMISSED',
      });
      toast.success('Product dismissed');
    } catch {
      toast.error('Failed to dismiss');
    }
  }

  async function handleLink() {
    if (!linkDialogItem || !linkProductId) return;
    try {
      await linkMutation.mutateAsync({
        id: linkDialogItem.discoveredProductId,
        productId: linkProductId,
      });
      toast.success('Linked to existing product');
      setLinkDialogItem(null);
      setLinkProductId('');
    } catch {
      toast.error('Failed to link');
    }
  }

  const columns: ColumnDef<DiscoveredProduct>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: 'brand',
      header: 'Brand',
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.brand ?? '—'}</span>,
    },
    {
      accessorKey: 'retailerSku',
      header: 'SKU',
      cell: ({ row }) => <code className="text-xs">{row.original.retailerSku}</code>,
    },
    {
      accessorKey: 'price',
      header: 'Price',
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.price ? `RM ${row.original.price}` : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'categoryHint',
      header: 'Category Hint',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">{row.original.categoryHint ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'discoveredAt',
      header: 'Discovered',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {formatDistanceToNow(new Date(row.original.discoveredAt), { addSuffix: true })}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const item = row.original;
        if (item.status !== 'PENDING') return null;
        return (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              title="Convert to product"
              onClick={() => handleConvert(item)}
              disabled={convertMutation.isPending}
            >
              <Check className="size-4 text-green-600" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              title="Link to existing product"
              onClick={() => {
                setLinkDialogItem(item);
                setLinkProductId(item.matchCandidateProductId ?? '');
              }}
            >
              <Link2 className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              title="Dismiss"
              onClick={() => handleDismiss(item)}
              disabled={updateStatus.isPending}
            >
              <X className="size-4 text-red-600" />
            </Button>
          </div>
        );
      },
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discovered Products"
        description={`${data?.total ?? 0} discovered products`}
      />

      <div className="flex items-center gap-3">
        <Select
          value={filterStatus}
          onValueChange={(v) => {
            setFilterStatus(v === 'all' ? '' : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="CONVERTED">Converted</SelectItem>
            <SelectItem value="LINKED">Linked</SelectItem>
            <SelectItem value="DISMISSED">Dismissed</SelectItem>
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
        emptyMessage="No discovered products found."
      />

      {/* Link to existing product dialog */}
      <Dialog
        open={linkDialogItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setLinkDialogItem(null);
            setLinkProductId('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link to Existing Product</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Link &quot;{linkDialogItem?.name}&quot; to an existing canonical product.
            </p>
            <div className="space-y-2">
              <Label htmlFor="linkProductId">Product ID</Label>
              <Input
                id="linkProductId"
                value={linkProductId}
                onChange={(e) => setLinkProductId(e.target.value)}
                placeholder="Paste product UUID"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLinkDialogItem(null)}>
                Cancel
              </Button>
              <Button onClick={handleLink} disabled={!linkProductId || linkMutation.isPending}>
                Link
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
