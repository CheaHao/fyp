'use client';

import { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus, Pencil, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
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
  useSupermarkets,
  useProductListings,
  useCreateProductListing,
  useUpdateProductListing,
  useDeleteProductListing,
} from '@/hooks/use-retailers';
import { useProducts } from '@/hooks/use-products';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { ProductListing } from '@/types';

const listingSchema = z.object({
  productId: z.string().min(1, 'Product is required'),
  supermarketId: z.string().min(1, 'Supermarket is required'),
  retailerSku: z.string().max(255).optional().or(z.literal('')),
  sourceUrl: z.string().url().optional().or(z.literal('')),
  packSize: z.string().max(50).optional().or(z.literal('')),
  packUnit: z.string().max(50).optional().or(z.literal('')),
  barcode: z.string().max(100).optional().or(z.literal('')),
});

type ListingFormValues = z.infer<typeof listingSchema>;

export default function ProductListingsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterSupermarket, setFilterSupermarket] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProductListing | null>(null);

  const { data, isLoading } = useProductListings({
    page,
    limit: pageSize,
    supermarketId: filterSupermarket || undefined,
  });
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const { data: productsRes } = useProducts({ limit: 200 });
  const supermarkets = supermarketsRes?.data ?? [];
  const products = productsRes?.data ?? [];
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );
  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p.name])), [products]);

  const createMutation = useCreateProductListing();
  const updateMutation = useUpdateProductListing();
  const deleteMutation = useDeleteProductListing();

  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      productId: '',
      supermarketId: '',
      retailerSku: '',
      sourceUrl: '',
      packSize: '',
      packUnit: '',
      barcode: '',
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      productId: '',
      supermarketId: '',
      retailerSku: '',
      sourceUrl: '',
      packSize: '',
      packUnit: '',
      barcode: '',
    });
    setDialogOpen(true);
  }

  function openEdit(listing: ProductListing) {
    setEditing(listing);
    form.reset({
      productId: listing.productId,
      supermarketId: listing.supermarketId,
      retailerSku: listing.retailerSku ?? '',
      sourceUrl: listing.sourceUrl ?? '',
      packSize: listing.packSize ?? '',
      packUnit: listing.packUnit ?? '',
      barcode: listing.barcode ?? '',
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: ListingFormValues) {
    if (editing) {
      await updateMutation.mutateAsync({
        id: editing.productListingId,
        data: {
          retailerSku: values.retailerSku || undefined,
          sourceUrl: values.sourceUrl || undefined,
          packSize: values.packSize || undefined,
          packUnit: values.packUnit || undefined,
          barcode: values.barcode || undefined,
        },
      });
      toast.success('Listing updated');
    } else {
      await createMutation.mutateAsync({
        productId: values.productId,
        supermarketId: values.supermarketId,
        retailerSku: values.retailerSku || undefined,
        sourceUrl: values.sourceUrl || undefined,
        packSize: values.packSize || undefined,
        packUnit: values.packUnit || undefined,
        barcode: values.barcode || undefined,
      });
      toast.success('Listing created');
    }
    setDialogOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success('Listing deleted'),
      onError: () => toast.error('Failed to delete listing'),
    });
  }

  const columns: ColumnDef<ProductListing>[] = [
    {
      accessorKey: 'productId',
      header: 'Product',
      cell: ({ row }) => (
        <span className="font-medium">
          {productMap.get(row.original.productId) ?? row.original.productId}
        </span>
      ),
    },
    {
      accessorKey: 'supermarketId',
      header: 'Supermarket',
      cell: ({ row }) => supermarketMap.get(row.original.supermarketId) ?? 'Unknown',
    },
    {
      accessorKey: 'retailerSku',
      header: 'SKU',
      cell: ({ row }) => <code className="text-xs">{row.original.retailerSku ?? '—'}</code>,
    },
    {
      id: 'pack',
      header: 'Pack',
      cell: ({ row }) => {
        const { packSize, packUnit } = row.original;
        return packSize || packUnit ? `${packSize ?? ''} ${packUnit ?? ''}`.trim() : '—';
      },
    },
    {
      accessorKey: 'barcode',
      header: 'Barcode',
      cell: ({ row }) => <code className="text-xs">{row.original.barcode ?? '—'}</code>,
    },
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.isActive ? 'active' : 'inactive'} />,
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const l = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" className="size-8" />}
              >
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(l)}>
                  <Pencil className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <ConfirmDialog
                  trigger={
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Trash2 className="mr-2 size-4" />
                      Delete
                    </DropdownMenuItem>
                  }
                  description="This will permanently delete this product listing."
                  onConfirm={() => handleDelete(l.productListingId)}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Listings"
        description="Product-to-supermarket mappings"
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Listing
          </Button>
        }
      />

      <div className="flex items-center gap-3">
        <Select
          value={filterSupermarket}
          onValueChange={(v) => {
            setFilterSupermarket(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder="All Supermarkets" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Supermarkets</SelectItem>
            {supermarkets.map((s) => (
              <SelectItem key={s.supermarketId} value={s.supermarketId}>
                {s.name}
              </SelectItem>
            ))}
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
        emptyMessage="No product listings found."
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Listing' : 'Create Listing'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {!editing && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Product *</Label>
                  <Select
                    value={form.watch('productId')}
                    onValueChange={(v) => form.setValue('productId', v ?? '')}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.productId} value={p.productId}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Supermarket *</Label>
                  <Select
                    value={form.watch('supermarketId')}
                    onValueChange={(v) => form.setValue('supermarketId', v ?? '')}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select supermarket" />
                    </SelectTrigger>
                    <SelectContent>
                      {supermarkets.map((s) => (
                        <SelectItem key={s.supermarketId} value={s.supermarketId}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="retailerSku">Retailer SKU</Label>
                <Input id="retailerSku" {...form.register('retailerSku')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="barcode">Barcode</Label>
                <Input id="barcode" {...form.register('barcode')} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="packSize">Pack Size</Label>
                <Input id="packSize" {...form.register('packSize')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="packUnit">Pack Unit</Label>
                <Input id="packUnit" {...form.register('packUnit')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sourceUrl">Source URL</Label>
              <Input id="sourceUrl" type="url" {...form.register('sourceUrl')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editing ? 'Save Changes' : 'Create'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
