'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus, Pencil, Trash2, Eye, Search } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { Badge } from '@/components/ui/badge';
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
  useProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
} from '@/hooks/use-products';
import { useCategories } from '@/hooks/use-categories';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { useAuth } from '@/components/providers/auth-provider';
import type { DietaryTag, Product } from '@/types';

const DIETARY_OPTIONS: Array<{ value: DietaryTag; label: string }> = [
  { value: 'halal', label: 'Halal' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
];

const DIETARY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  DIETARY_OPTIONS.map((o) => [o.value, o.label]),
);

const productSchema = z.object({
  name: z.string().min(1, 'Name is required').max(500),
  brand: z.string().max(255).optional().or(z.literal('')),
  categoryId: z.string().optional().or(z.literal('')),
  unitLabel: z.string().max(100).optional().or(z.literal('')),
  unitSize: z.string().max(100).optional().or(z.literal('')),
  barcode: z.string().max(100).optional().or(z.literal('')),
  dietaryTags: z.array(z.string()).optional(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export default function ProductsPage() {
  const { isManager } = useAuth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const { data, isLoading } = useProducts({
    page,
    limit: pageSize,
    categoryId: filterCategory || undefined,
  });
  const { data: categoriesData } = useCategories({ limit: 200 });
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const deleteMutation = useDeleteProduct();

  const categories = categoriesData?.data ?? [];
  const categoryMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.categoryId, c.categoryName);
    return m;
  }, [categories]);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      brand: '',
      categoryId: '',
      unitLabel: '',
      unitSize: '',
      barcode: '',
      dietaryTags: [],
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: '',
      brand: '',
      categoryId: '',
      unitLabel: '',
      unitSize: '',
      barcode: '',
      dietaryTags: [],
    });
    setDialogOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    form.reset({
      name: product.name,
      brand: product.brand ?? '',
      categoryId: product.categoryId ?? '',
      unitLabel: product.unitLabel ?? '',
      unitSize: product.unitSize ?? '',
      barcode: product.barcode ?? '',
      dietaryTags: product.dietaryTags ?? [],
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: ProductFormValues) {
    const payload = {
      name: values.name,
      brand: values.brand || undefined,
      categoryId: values.categoryId || undefined,
      unitLabel: values.unitLabel || undefined,
      unitSize: values.unitSize || undefined,
      barcode: values.barcode || undefined,
      dietaryTags: (values.dietaryTags ?? []) as DietaryTag[],
    };
    if (editing) {
      await updateMutation.mutateAsync({
        id: editing.productId,
        data: payload,
      });
      toast.success('Product updated');
      // Clear search so updated product is visible even if name changed
      if (search) setSearch('');
      // If the product's category changed while a category filter is active,
      // reset the filter so the updated product remains visible.
      const effectiveCategoryId =
        payload.categoryId !== undefined
          ? (payload.categoryId ?? null)
          : (editing.categoryId ?? null);
      if (filterCategory && effectiveCategoryId !== filterCategory) {
        setFilterCategory('');
        setPage(1);
      }
    } else {
      await createMutation.mutateAsync(payload);
      toast.success('Product created');
    }
    setDialogOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Product deleted');
        }
      },
      onError: () => toast.error('Failed to delete product'),
    });
  }

  // Client-side search filter (backend doesn't support search param)
  const filteredData = useMemo(() => {
    if (!search || !data?.data) return data?.data ?? [];
    const q = search.toLowerCase();
    return data.data.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q),
    );
  }, [data?.data, search]);

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <div className="max-w-[240px]">
          <Link
            href={`/admin/products/${row.original.productId}`}
            className="block truncate font-medium hover:underline"
            title={row.original.name}
          >
            {row.original.name}
          </Link>
        </div>
      ),
    },
    {
      accessorKey: 'brand',
      header: 'Brand',
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.brand ?? '—'}</span>,
    },
    {
      accessorKey: 'categoryId',
      header: 'Category',
      cell: ({ row }) => {
        const catId = row.original.categoryId;
        return (
          <span className="text-muted-foreground">
            {catId ? (categoryMap.get(catId) ?? 'Unknown') : '—'}
          </span>
        );
      },
    },
    {
      accessorKey: 'barcode',
      header: 'Barcode',
      cell: ({ row }) => (
        <code className="text-muted-foreground text-xs">{row.original.barcode ?? '—'}</code>
      ),
    },
    {
      accessorKey: 'dietaryTags',
      header: 'Dietary Tags',
      cell: ({ row }) => {
        const tags = row.original.dietaryTags;
        if (!tags || tags.length === 0) return <span className="text-muted-foreground">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[10px]">
                {DIETARY_LABEL_MAP[tag] ?? tag}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      accessorKey: 'unitLabel',
      header: 'Unit',
      cell: ({ row }) => {
        const { unitLabel, unitSize } = row.original;
        if (!unitLabel && !unitSize) return '—';
        return `${unitSize ?? ''} ${unitLabel ?? ''}`.trim();
      },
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
        const product = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem render={<Link href={`/admin/products/${product.productId}`} />}>
                  <Eye className="mr-2 size-4" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openEdit(product)}>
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
                  description={
                    isManager
                      ? `This will permanently delete "${product.name}".`
                      : `This will submit a request to delete "${product.name}" for manager approval. This action is irreversible — once submitted, the request cannot be recalled. A manager will need to approve or reject it.`
                  }
                  confirmLabel={isManager ? 'Delete' : 'Submit Request'}
                  onConfirm={() => handleDelete(product.productId)}
                  pendingCheck={
                    isManager ? undefined : { entityType: 'product', entityId: product.productId }
                  }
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
        title="Products"
        description={`${data?.total ?? 0} products total`}
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Product
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search name, brand, barcode…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select
          value={filterCategory}
          onValueChange={(v) => {
            setFilterCategory(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Categories">
              {filterCategory
                ? (categoryMap.get(filterCategory) ?? 'All Categories')
                : 'All Categories'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.categoryId} value={c.categoryId}>
                {c.categoryName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={filteredData}
        pageCount={totalPages}
        pageIndex={page - 1}
        pageSize={pageSize}
        onPageChange={(p) => setPage(p + 1)}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        isLoading={isLoading}
        emptyMessage="No products found."
      />

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Create Product'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input id="name" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-destructive text-sm">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="brand">Brand</Label>
                <Input id="brand" {...form.register('brand')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="categoryId">Category</Label>
                <Select
                  value={form.watch('categoryId') ?? ''}
                  onValueChange={(v) => form.setValue('categoryId', v === 'none' ? '' : (v ?? ''))}
                >
                  <SelectTrigger className="w-full truncate">
                    <SelectValue placeholder="Select category">
                      {form.watch('categoryId')
                        ? (categoryMap.get(form.watch('categoryId')!) ?? 'Unknown')
                        : 'Select category'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.categoryId} value={c.categoryId}>
                        {c.categoryName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unitSize">Unit Size</Label>
                <Input id="unitSize" {...form.register('unitSize')} placeholder="e.g. 500" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitLabel">Unit Label</Label>
                <Input
                  id="unitLabel"
                  {...form.register('unitLabel')}
                  placeholder="e.g. ml, g, kg"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="barcode">Barcode</Label>
              <Input id="barcode" {...form.register('barcode')} />
            </div>
            <div className="space-y-2">
              <Label>Dietary Tags</Label>
              <div className="flex flex-wrap gap-3">
                {DIETARY_OPTIONS.map((opt) => {
                  const tags = form.watch('dietaryTags') ?? [];
                  const checked = tags.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="flex items-center gap-1.5 text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const current = form.getValues('dietaryTags') ?? [];
                          form.setValue(
                            'dietaryTags',
                            e.target.checked
                              ? [...current, opt.value]
                              : current.filter((t) => t !== opt.value),
                            { shouldDirty: true },
                          );
                        }}
                        className="size-4 rounded border accent-primary"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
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
