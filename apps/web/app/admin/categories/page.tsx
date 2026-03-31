'use client';

import { useState } from 'react';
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
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from '@/hooks/use-categories';
import type { Category } from '@/types';

const categorySchema = z.object({
  categoryName: z.string().min(1, 'Name is required').max(255),
  parentName: z.string().max(255).optional().or(z.literal('')),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export default function CategoriesPage() {
  const { isManager } = useAuth();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  const { data, isLoading } = useCategories({ page, limit: 50 });
  const { data: allCategoriesData } = useCategories({ limit: 200 });
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const deleteMutation = useDeleteCategory();

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { categoryName: '', parentName: '' },
  });

  function openCreate() {
    setEditing(null);
    form.reset({ categoryName: '', parentName: '' });
    setDialogOpen(true);
  }

  function openEdit(category: Category) {
    setEditing(category);
    form.reset({
      categoryName: category.categoryName,
      parentName: category.parentName ?? '',
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: CategoryFormValues) {
    const payload = {
      categoryName: values.categoryName,
      parentName: values.parentName || undefined,
    };
    if (editing) {
      await updateMutation.mutateAsync({
        id: editing.categoryId,
        data: payload,
      });
      toast.success('Category updated');
    } else {
      await createMutation.mutateAsync(payload);
      toast.success('Category created');
    }
    setDialogOpen(false);
  }

  function handleDelete(id: string) {
    deleteMutation.mutate(id, {
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Category deleted');
        }
      },
      onError: () => toast.error('Failed to delete category'),
    });
  }

  const columns: ColumnDef<Category>[] = [
    {
      accessorKey: 'categoryName',
      header: 'Name',
      cell: ({ row }) => <span className="font-medium">{row.original.categoryName}</span>,
    },
    {
      accessorKey: 'parentName',
      header: 'Parent',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.parentName ?? '—'}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const cat = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(cat)}>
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
                      ? `This will permanently delete "${cat.categoryName}".`
                      : `This will submit a request to delete "${cat.categoryName}" for manager approval. This action is irreversible — once submitted, the request cannot be recalled. A manager will need to approve or reject it.`
                  }
                  confirmLabel={isManager ? 'Delete' : 'Submit Request'}
                  onConfirm={() => handleDelete(cat.categoryId)}
                  pendingCheck={
                    isManager ? undefined : { entityType: 'category', entityId: cat.categoryId }
                  }
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const totalPages = data ? Math.ceil(data.total / 50) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Manage product categories"
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Category
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        pageCount={totalPages}
        pageIndex={page - 1}
        pageSize={50}
        onPageChange={(p) => setPage(p + 1)}
        isLoading={isLoading}
        emptyMessage="No categories found."
      />

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Category' : 'Create Category'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="categoryName">Name</Label>
              <Input
                id="categoryName"
                {...form.register('categoryName')}
                placeholder="e.g. Dairy"
              />
              {form.formState.errors.categoryName && (
                <p className="text-destructive text-sm">
                  {form.formState.errors.categoryName.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentName">Parent Category (optional)</Label>
              <Select
                value={form.watch('parentName') ?? ''}
                onValueChange={(v) => form.setValue('parentName', v === 'none' ? '' : (v ?? ''))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select parent category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {(allCategoriesData?.data ?? [])
                    .filter((c) => !editing || c.categoryId !== editing.categoryId)
                    .map((c) => (
                      <SelectItem key={c.categoryId} value={c.categoryName}>
                        {c.categoryName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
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
