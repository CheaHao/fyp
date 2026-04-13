'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Check, X, Link2, Pencil, Trash2, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  useDiscoveredProducts,
  useUpdateDiscoveredProductStatus,
  useConvertDiscoveredProduct,
  useLinkDiscoveredProduct,
  useUpdateDiscoveredProduct,
  useDeleteDiscoveredProduct,
} from '@/hooks/use-discovered-products';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { DiscoveredProduct } from '@/types';

export default function DiscoveredProductsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterStatus, setFilterStatus] = useState('pending');

  // Dialog states
  const [linkDialogItem, setLinkDialogItem] = useState<DiscoveredProduct | null>(null);
  const [linkProductId, setLinkProductId] = useState('');
  const [editDialogItem, setEditDialogItem] = useState<DiscoveredProduct | null>(null);
  const [editForm, setEditForm] = useState({ name: '', brand: '', price: '', categoryHint: '' });
  const [deleteDialogItem, setDeleteDialogItem] = useState<DiscoveredProduct | null>(null);

  const { data, isLoading } = useDiscoveredProducts({
    page,
    limit: pageSize,
    status: filterStatus || undefined,
  });
  const updateStatus = useUpdateDiscoveredProductStatus();
  const convertMutation = useConvertDiscoveredProduct();
  const linkMutation = useLinkDiscoveredProduct();
  const updateMutation = useUpdateDiscoveredProduct();
  const deleteMutation = useDeleteDiscoveredProduct();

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

  function openEditDialog(item: DiscoveredProduct) {
    setEditDialogItem(item);
    setEditForm({
      name: item.name,
      brand: item.brand ?? '',
      price: item.price ?? '',
      categoryHint: item.categoryHint ?? '',
    });
  }

  async function handleEdit() {
    if (!editDialogItem) return;
    try {
      await updateMutation.mutateAsync({
        id: editDialogItem.discoveredProductId,
        data: {
          name: editForm.name || undefined,
          brand: editForm.brand || undefined,
          price: editForm.price || undefined,
          categoryHint: editForm.categoryHint || undefined,
        },
      });
      toast.success('Product updated');
      setEditDialogItem(null);
    } catch {
      toast.error('Failed to update');
    }
  }

  async function handleDelete() {
    if (!deleteDialogItem) return;
    try {
      await deleteMutation.mutateAsync(deleteDialogItem.discoveredProductId);
      toast.success('Product deleted');
      setDeleteDialogItem(null);
    } catch {
      toast.error('Failed to delete');
    }
  }

  const columns: ColumnDef<DiscoveredProduct>[] = [
    {
      accessorKey: 'name',
      header: 'Discovered Product',
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div className="space-y-1">
            <span className="font-medium">{item.name}</span>
            {item.brand && <div className="text-muted-foreground text-xs">Brand: {item.brand}</div>}
            {/* Show match candidate for pending items */}
            {item.status === 'pending' &&
              item.matchCandidateProductId &&
              item.matchCandidateName && (
                <div className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs dark:border-amber-800 dark:bg-amber-950">
                  <div className="mb-0.5 font-medium text-amber-700 dark:text-amber-400">
                    Possible match found
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
                    <span className="truncate">{item.matchCandidateName}</span>
                    {item.matchCandidateBrand && (
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {item.matchCandidateBrand}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-amber-500">
                    <ArrowRight className="size-3" />
                    <span>
                      Brand mismatch: <strong>{item.brand ?? 'none'}</strong> vs{' '}
                      <strong>{item.matchCandidateBrand ?? 'none'}</strong>
                    </span>
                  </div>
                </div>
              )}
            {item.status === 'pending' &&
              item.matchCandidateProductId &&
              !item.matchCandidateName && (
                <div className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs dark:border-amber-800 dark:bg-amber-950">
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    Match candidate removed — consider converting or dismissing
                  </span>
                </div>
              )}
            {item.status === 'pending' && !item.matchCandidateProductId && (
              <div className="mt-1.5 rounded-md border border-blue-200 bg-blue-50 p-2 text-xs dark:border-blue-800 dark:bg-blue-950">
                <span className="font-medium text-blue-700 dark:text-blue-400">
                  New product — no similar match found
                </span>
              </div>
            )}
          </div>
        );
      },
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
        return (
          <TooltipProvider delay={300}>
            <div className="flex justify-end gap-1">
              {item.status === 'pending' && (
                <>
                  <Tooltip>
                    <TooltipTrigger
                      className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                      onClick={() => handleConvert(item)}
                      disabled={convertMutation.isPending}
                    >
                      <Check className="size-4 text-green-600" />
                    </TooltipTrigger>
                    <TooltipContent>Convert to new product</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                      onClick={() => {
                        setLinkDialogItem(item);
                        setLinkProductId(item.matchCandidateProductId ?? '');
                      }}
                    >
                      <Link2 className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent>Link to existing product</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                      onClick={() => handleDismiss(item)}
                      disabled={updateStatus.isPending}
                    >
                      <X className="size-4 text-red-600" />
                    </TooltipTrigger>
                    <TooltipContent>Dismiss</TooltipContent>
                  </Tooltip>
                </>
              )}
              <Tooltip>
                <TooltipTrigger
                  className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                  onClick={() => openEditDialog(item)}
                >
                  <Pencil className="size-4" />
                </TooltipTrigger>
                <TooltipContent>Edit</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                  onClick={() => setDeleteDialogItem(item)}
                >
                  <Trash2 className="size-4 text-red-600" />
                </TooltipTrigger>
                <TooltipContent>Delete</TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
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
            setFilterStatus(v === 'all' || v === null ? '' : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="dismissed">Dismissed</SelectItem>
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
            <DialogDescription>
              Link &quot;{linkDialogItem?.name}&quot; to an existing canonical product.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {linkDialogItem?.matchCandidateProductId && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
                <div className="mb-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                  Suggested match
                </div>
                <div className="text-sm">
                  <span className="font-medium">{linkDialogItem.matchCandidateName}</span>
                  {linkDialogItem.matchCandidateBrand && (
                    <span className="text-muted-foreground">
                      {' '}
                      ({linkDialogItem.matchCandidateBrand})
                    </span>
                  )}
                </div>
                <code className="mt-1 block text-xs text-muted-foreground">
                  {linkDialogItem.matchCandidateProductId}
                </code>
              </div>
            )}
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

      {/* Edit discovered product dialog */}
      <Dialog
        open={editDialogItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditDialogItem(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Discovered Product</DialogTitle>
            <DialogDescription>Update the product details before review.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editName">Name</Label>
              <Input
                id="editName"
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editBrand">Brand</Label>
              <Input
                id="editBrand"
                value={editForm.brand}
                onChange={(e) => setEditForm((f) => ({ ...f, brand: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="editPrice">Price (RM)</Label>
                <Input
                  id="editPrice"
                  value={editForm.price}
                  onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editCategory">Category Hint</Label>
                <Input
                  id="editCategory"
                  value={editForm.categoryHint}
                  onChange={(e) => setEditForm((f) => ({ ...f, categoryHint: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditDialogItem(null)}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={updateMutation.isPending}>
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={deleteDialogItem !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteDialogItem(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Discovered Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{deleteDialogItem?.name}&quot;? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
