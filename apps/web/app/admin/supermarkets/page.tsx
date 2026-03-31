'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Plus, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useSupermarkets,
  useCreateSupermarket,
  useUpdateSupermarket,
  useDeleteSupermarket,
} from '@/hooks/use-retailers';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { Supermarket } from '@/types';

const supermarketSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  websiteUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
});

type SupermarketFormValues = z.infer<typeof supermarketSchema>;

export default function SupermarketsPage() {
  const { isManager } = useAuth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Supermarket | null>(null);

  const { data, isLoading } = useSupermarkets({ page, limit: pageSize });
  const createMutation = useCreateSupermarket();
  const updateMutation = useUpdateSupermarket();
  const deleteMutation = useDeleteSupermarket();

  const form = useForm<SupermarketFormValues>({
    resolver: zodResolver(supermarketSchema),
    defaultValues: { name: '', websiteUrl: '' },
  });

  function openCreate() {
    setEditing(null);
    form.reset({ name: '', websiteUrl: '' });
    setDialogOpen(true);
  }

  function openEdit(s: Supermarket) {
    setEditing(s);
    form.reset({ name: s.name, websiteUrl: s.websiteUrl ?? '' });
    setDialogOpen(true);
  }

  async function onSubmit(values: SupermarketFormValues) {
    const payload = {
      name: values.name,
      websiteUrl: values.websiteUrl || undefined,
    };
    if (editing) {
      await updateMutation.mutateAsync({
        id: editing.supermarketId,
        data: payload,
      });
      toast.success('Supermarket updated');
    } else {
      await createMutation.mutateAsync(payload);
      toast.success('Supermarket created');
    }
    setDialogOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Supermarket deleted');
        }
      },
      onError: () => toast.error('Failed to delete supermarket'),
    });
  }

  const columns: ColumnDef<Supermarket>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: 'websiteUrl',
      header: 'Website',
      cell: ({ row }) => {
        const url = row.original.websiteUrl;
        if (!url) return <span className="text-muted-foreground">—</span>;
        return (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary inline-flex items-center gap-1 text-sm hover:underline"
          >
            {new URL(url).hostname}
            <ExternalLink className="size-3" />
          </a>
        );
      },
    },
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.isActive ? 'active' : 'inactive'} />,
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {format(new Date(row.original.createdAt), 'MMM dd, yyyy')}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(s)}>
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
                      ? `This will permanently delete "${s.name}" and all associated stores/listings.`
                      : `This will submit a request to delete "${s.name}" for manager approval. This action is irreversible — once submitted, the request cannot be recalled. A manager will need to approve or reject it.`
                  }
                  confirmLabel={isManager ? 'Delete' : 'Submit Request'}
                  onConfirm={() => handleDelete(s.supermarketId)}
                  pendingCheck={
                    isManager
                      ? undefined
                      : { entityType: 'supermarket', entityId: s.supermarketId }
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
        title="Supermarkets"
        description="Manage supermarket chains"
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Supermarket
          </Button>
        }
      />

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
        emptyMessage="No supermarkets found."
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Supermarket' : 'Add Supermarket'}</DialogTitle>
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
            <div className="space-y-2">
              <Label htmlFor="websiteUrl">Website URL</Label>
              <Input
                id="websiteUrl"
                type="url"
                {...form.register('websiteUrl')}
                placeholder="https://example.com"
              />
              {form.formState.errors.websiteUrl && (
                <p className="text-destructive text-sm">
                  {form.formState.errors.websiteUrl.message}
                </p>
              )}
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
