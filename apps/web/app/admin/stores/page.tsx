'use client';

import { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus, Pencil, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';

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
import { Textarea } from '@/components/ui/textarea';
import {
  useSupermarkets,
  useStores,
  useCreateStore,
  useUpdateStore,
  useDeleteStore,
} from '@/hooks/use-retailers';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Store } from '@/types';

const storeSchema = z.object({
  supermarketId: z.string().min(1, 'Supermarket is required'),
  name: z.string().min(1, 'Name is required').max(255),
  address: z.string().max(500).optional().or(z.literal('')),
  lat: z.coerce.number().min(-90).max(90).optional().or(z.literal('')),
  lon: z.coerce.number().min(-180).max(180).optional().or(z.literal('')),
  openingHours: z.string().max(1000).optional().or(z.literal('')),
});

type StoreFormValues = z.infer<typeof storeSchema>;

export default function StoresPage() {
  const { isManager } = useAuth();
  const isMobile = useIsMobile();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterSupermarket, setFilterSupermarket] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Store | null>(null);

  const { data, isLoading } = useStores({
    page,
    limit: pageSize,
    supermarketId: filterSupermarket || undefined,
  });
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const supermarkets = useMemo(() => supermarketsRes?.data ?? [], [supermarketsRes?.data]);
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );

  const createMutation = useCreateStore();
  const updateMutation = useUpdateStore();
  const deleteMutation = useDeleteStore();

  const form = useForm<StoreFormValues>({
    resolver: zodResolver(storeSchema),
    defaultValues: { supermarketId: '', name: '', address: '', lat: '', lon: '', openingHours: '' },
  });

  function openCreate() {
    setEditing(null);
    form.reset({ supermarketId: '', name: '', address: '', lat: '', lon: '', openingHours: '' });
    setDialogOpen(true);
  }

  function openEdit(store: Store) {
    setEditing(store);
    form.reset({
      supermarketId: store.supermarketId,
      name: store.name,
      address: store.address ?? '',
      lat: store.lat ?? '',
      lon: store.lon ?? '',
      openingHours: store.openingHours ?? '',
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: StoreFormValues) {
    const lat = typeof values.lat === 'number' ? values.lat : undefined;
    const lon = typeof values.lon === 'number' ? values.lon : undefined;
    if (editing) {
      await updateMutation.mutateAsync({
        id: editing.storeId,
        data: {
          name: values.name,
          address: values.address || undefined,
          lat,
          lon,
          openingHours: values.openingHours || undefined,
        },
      });
      toast.success('Store updated');
    } else {
      await createMutation.mutateAsync({
        supermarketId: values.supermarketId,
        name: values.name,
        address: values.address || undefined,
        lat,
        lon,
        openingHours: values.openingHours || undefined,
      });
      toast.success('Store created');
    }
    setDialogOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Store deleted');
        }
      },
      onError: () => toast.error('Failed to delete store'),
    });
  }

  const nameColumn: ColumnDef<Store> = {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <span className="inline-block max-w-36 truncate font-medium sm:max-w-none">
        {row.original.name}
      </span>
    ),
  };

  const supermarketColumn: ColumnDef<Store> = {
    accessorKey: 'supermarketId',
    header: isMobile ? 'Chain' : 'Supermarket',
    cell: ({ row }) => (
      <span className="text-muted-foreground inline-block max-w-32 truncate sm:max-w-none">
        {supermarketMap.get(row.original.supermarketId) ?? 'Unknown'}
      </span>
    ),
  };

  const addressColumn: ColumnDef<Store> = {
    accessorKey: 'address',
    header: 'Address',
    cell: ({ row }) => (
      <span className="text-muted-foreground inline-block max-w-80 truncate">
        {row.original.address ?? '-'}
      </span>
    ),
  };

  const openingHoursColumn: ColumnDef<Store> = {
    accessorKey: 'openingHours',
    header: 'Opening Hours',
    cell: ({ row }) => (
      <span className="text-muted-foreground max-w-xs truncate text-xs">
        {row.original.openingHours ?? '-'}
      </span>
    ),
  };

  const statusColumn: ColumnDef<Store> = {
    accessorKey: 'isActive',
    header: 'Status',
    cell: ({ row }) => <StatusBadge status={row.original.isActive ? 'active' : 'inactive'} />,
  };

  const actionsColumn: ColumnDef<Store> = {
    id: 'actions',
    header: '',
    cell: ({ row }) => {
      const store = row.original;
      return (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openEdit(store)}>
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
                    ? `This will permanently delete "${store.name}".`
                    : `This will submit a request to delete "${store.name}" for manager approval. This action is irreversible - once submitted, the request cannot be recalled. A manager will need to approve or reject it.`
                }
                confirmLabel={isManager ? 'Delete' : 'Submit Request'}
                onConfirm={() => handleDelete(store.storeId)}
                pendingCheck={
                  isManager ? undefined : { entityType: 'store', entityId: store.storeId }
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  };

  const columns: ColumnDef<Store>[] = isMobile
    ? [nameColumn, supermarketColumn, statusColumn, actionsColumn]
    : [
        nameColumn,
        supermarketColumn,
        addressColumn,
        openingHoursColumn,
        statusColumn,
        actionsColumn,
      ];
  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stores"
        description="Manage physical store locations"
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Store
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={filterSupermarket}
          onValueChange={(v) => {
            setFilterSupermarket(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full max-w-sm sm:w-56">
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
        emptyMessage="No stores found."
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Store' : 'Add Store'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {!editing && (
              <div className="space-y-2">
                <Label htmlFor="supermarketId">
                  Supermarket <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={form.watch('supermarketId')}
                  onValueChange={(v) => form.setValue('supermarketId', v ?? '')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select supermarket">
                      {form.watch('supermarketId')
                        ? (supermarketMap.get(form.watch('supermarketId')) ?? 'Unknown')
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
                {form.formState.errors.supermarketId && (
                  <p className="text-destructive text-sm">
                    {form.formState.errors.supermarketId.message}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input id="name" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-destructive text-sm">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" {...form.register('address')} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lat">Latitude</Label>
                <Input id="lat" type="number" step="any" {...form.register('lat')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lon">Longitude</Label>
                <Input id="lon" type="number" step="any" {...form.register('lon')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="openingHours">Opening Hours</Label>
              <Textarea
                id="openingHours"
                {...form.register('openingHours')}
                placeholder="e.g. Mon-Fri: 8:00-22:00, Sat-Sun: 9:00-21:00"
                rows={3}
              />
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
