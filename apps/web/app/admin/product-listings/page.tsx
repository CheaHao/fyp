'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
  useSupermarkets,
  useProductListings,
  useCreateProductListing,
  useUpdateProductListing,
  useDeleteProductListing,
} from '@/hooks/use-retailers';
import { useProducts, useCreateProduct } from '@/hooks/use-products';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { UseFormReturn } from 'react-hook-form';
import type { Product, ProductListing } from '@/types';

const listingSchema = z.object({
  productId: z.string().optional().or(z.literal('')),
  productName: z.string().optional().or(z.literal('')),
  supermarketId: z.string().min(1, 'Supermarket is required'),
  retailerSku: z.string().max(255).optional().or(z.literal('')),
  sourceUrl: z.string().url().optional().or(z.literal('')),
  packSize: z.string().max(50).optional().or(z.literal('')),
  packUnit: z.string().max(50).optional().or(z.literal('')),
  barcode: z.string().max(100).optional().or(z.literal('')),
});

type ListingFormValues = z.infer<typeof listingSchema>;

function ProductNameField({
  form,
  products,
  listings,
  supermarketId,
}: {
  form: UseFormReturn<ListingFormValues>;
  products: Product[];
  listings: ProductListing[];
  supermarketId: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 10);
  }, [query, products]);

  // Duplicate check: does a listing already exist for this product + supermarket?
  const selectedName = form.watch('productName') ?? '';
  const duplicateWarning = useMemo(() => {
    if (!selectedName.trim() || !supermarketId) return null;
    const matchedProduct = products.find(
      (p) => p.name.toLowerCase() === selectedName.toLowerCase(),
    );
    if (!matchedProduct) return null;
    const dup = listings.find(
      (l) => l.productId === matchedProduct.productId && l.supermarketId === supermarketId,
    );
    return dup ? 'A listing for this product and supermarket already exists.' : null;
  }, [selectedName, supermarketId, products, listings]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="space-y-2" ref={wrapperRef}>
      <Label htmlFor="productName">
        Product Name <span className="text-destructive">*</span>
      </Label>
      <div className="relative">
        <Input
          id="productName"
          autoComplete="off"
          placeholder="Search or type new product name"
          value={query || selectedName}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            form.setValue('productName', v);
            form.setValue('productId', '');
            setOpen(true);
          }}
          onFocus={() => query.trim() && setOpen(true)}
        />
        {open && filtered.length > 0 && (
          <ul className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-md border bg-popover p-1 shadow-md">
            {filtered.map((p) => (
              <li
                key={p.productId}
                className="cursor-pointer rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                onMouseDown={() => {
                  form.setValue('productId', p.productId);
                  form.setValue('productName', p.name);
                  setQuery('');
                  setOpen(false);
                }}
              >
                {p.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {duplicateWarning && (
        <p className="flex items-center gap-1 text-xs text-amber-600">
          <AlertTriangle className="size-3" />
          {duplicateWarning}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Select an existing product or type a new name to create one
      </p>
    </div>
  );
}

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
  const { data: productsRes } = useProducts({ limit: 9999 });
  const supermarkets = useMemo(() => supermarketsRes?.data ?? [], [supermarketsRes]);
  const products = useMemo(() => productsRes?.data ?? [], [productsRes]);
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );
  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p.name])), [products]);

  const createMutation = useCreateProductListing();
  const updateMutation = useUpdateProductListing();
  const deleteMutation = useDeleteProductListing();
  const createProductMutation = useCreateProduct();

  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      productId: '',
      productName: '',
      supermarketId: '',
      retailerSku: '',
      sourceUrl: '',
      packSize: '',
      packUnit: '',
      barcode: '',
    },
  });
  const selectedSupermarketId = useWatch({
    control: form.control,
    name: 'supermarketId',
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      productId: '',
      productName: '',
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
      // Resolve product: use existing ID or find/create by name
      let productId = values.productId;
      const productName = values.productName?.trim();
      if (!productId && productName) {
        const existing = products.find((p) => p.name.toLowerCase() === productName.toLowerCase());
        if (existing) {
          productId = existing.productId;
        } else {
          const created = await createProductMutation.mutateAsync({ name: productName });
          productId = created.data.productId;
        }
      }
      if (!productId) {
        toast.error('Product name is required');
        return;
      }
      await createMutation.mutateAsync({
        productId,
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
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Listing deleted');
        }
      },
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
              <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(l)}>
                  <Pencil className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <ConfirmDialog
                  trigger={
                    <DropdownMenuItem>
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
            <SelectValue placeholder="All Supermarkets">
              {filterSupermarket
                ? (supermarketMap.get(filterSupermarket) ?? 'All Supermarkets')
                : 'All Supermarkets'}
            </SelectValue>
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
                <ProductNameField
                  form={form}
                  products={products}
                  listings={data?.data ?? []}
                  supermarketId={selectedSupermarketId ?? ''}
                />
                <div className="space-y-2">
                  <Label>
                    Supermarket <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={selectedSupermarketId}
                    onValueChange={(v) => form.setValue('supermarketId', v ?? '')}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select supermarket">
                        {selectedSupermarketId
                          ? (supermarketMap.get(selectedSupermarketId) ?? 'Unknown')
                          : 'Select supermarket'}
                      </SelectValue>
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
