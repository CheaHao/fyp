'use client';

import { use, useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, RefreshCw, Package, Store, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAidProgram,
  useAidProductEligibility,
  useCreateAidProductEligibility,
  useUpdateAidProductEligibility,
  useDeleteAidProductEligibility,
  useAidSupermarketEligibility,
  useCreateAidSupermarketEligibility,
  useUpdateAidSupermarketEligibility,
  useDeleteAidSupermarketEligibility,
  useSyncSara,
} from '@/hooks/use-aid';
import { useProducts } from '@/hooks/use-products';
import { useSupermarkets } from '@/hooks/use-retailers';

export default function AidProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const { data: programRes, isLoading } = useAidProgram(id);
  const program = programRes?.data;

  const { data: productElig } = useAidProductEligibility(id);
  const { data: supermarketElig } = useAidSupermarketEligibility(id);

  const productEligList = productElig?.data ?? [];
  const supermarketEligList = supermarketElig?.data ?? [];

  const createProductElig = useCreateAidProductEligibility(id);
  const updateProductElig = useUpdateAidProductEligibility(id);
  const deleteProductElig = useDeleteAidProductEligibility(id);
  const createSupermarketElig = useCreateAidSupermarketEligibility(id);
  const updateSupermarketElig = useUpdateAidSupermarketEligibility(id);
  const deleteSupermarketElig = useDeleteAidSupermarketEligibility(id);
  const syncSara = useSyncSara(id);

  const { data: productsRes } = useProducts({ limit: 200 });
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const products = productsRes?.data ?? [];
  const supermarkets = supermarketsRes?.data ?? [];

  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p.name])), [products]);
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );

  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addSupermarketOpen, setAddSupermarketOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSupermarketId, setSelectedSupermarketId] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<{
    type: 'product' | 'supermarket';
    eligibilityId: string;
    eligible: boolean;
    effectiveFrom: string;
    effectiveTo: string;
  } | null>(null);

  function openEditProduct(pe: (typeof productEligList)[0]) {
    setEditTarget({
      type: 'product',
      eligibilityId: pe.aidProductEligibilityId,
      eligible: pe.eligible,
      effectiveFrom: pe.effectiveFrom?.slice(0, 10) ?? '',
      effectiveTo: pe.effectiveTo?.slice(0, 10) ?? '',
    });
    setEditOpen(true);
  }

  function openEditSupermarket(se: (typeof supermarketEligList)[0]) {
    setEditTarget({
      type: 'supermarket',
      eligibilityId: se.aidSupermarketEligibilityId,
      eligible: se.eligible,
      effectiveFrom: se.effectiveFrom?.slice(0, 10) ?? '',
      effectiveTo: se.effectiveTo?.slice(0, 10) ?? '',
    });
    setEditOpen(true);
  }

  async function handleEditSave() {
    if (!editTarget) return;
    const data = {
      eligible: editTarget.eligible,
      effectiveFrom: editTarget.effectiveFrom || undefined,
      effectiveTo: editTarget.effectiveTo || undefined,
    };
    if (editTarget.type === 'product') {
      await updateProductElig.mutateAsync({ eligibilityId: editTarget.eligibilityId, data });
    } else {
      await updateSupermarketElig.mutateAsync({ eligibilityId: editTarget.eligibilityId, data });
    }
    toast.success('Eligibility updated');
    setEditOpen(false);
    setEditTarget(null);
  }

  async function handleAddProduct() {
    if (!selectedProductId) return;
    await createProductElig.mutateAsync({ productId: selectedProductId });
    toast.success('Product eligibility added');
    setAddProductOpen(false);
    setSelectedProductId('');
  }

  async function handleAddSupermarket() {
    if (!selectedSupermarketId) return;
    await createSupermarketElig.mutateAsync({
      supermarketId: selectedSupermarketId,
    });
    toast.success('Supermarket eligibility added');
    setAddSupermarketOpen(false);
    setSelectedSupermarketId('');
  }

  async function handleSync() {
    try {
      const result = await syncSara.mutateAsync();
      toast.success(`SARA sync: ${result.eligible} / ${result.total} eligible`);
    } catch {
      toast.error('SARA sync failed');
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!program) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">Program not found.</p>
        <Button variant="outline" render={<Link href="/admin/aid-programs" />}>
          <ArrowLeft className="mr-2 size-4" />
          Back
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={program.name}
        description={program.description ?? undefined}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" render={<Link href="/admin/aid-programs" />}>
              <ArrowLeft className="mr-2 size-4" />
              Back
            </Button>
            <Button variant="outline" onClick={handleSync} disabled={syncSara.isPending}>
              <RefreshCw className="mr-2 size-4" />
              {syncSara.isPending ? 'Syncing…' : 'Sync SARA'}
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products" className="gap-2">
            <Package className="size-4" />
            Products ({productEligList.length})
          </TabsTrigger>
          <TabsTrigger value="supermarkets" className="gap-2">
            <Store className="size-4" />
            Supermarkets ({supermarketEligList.length})
          </TabsTrigger>
        </TabsList>

        {/* Products Tab */}
        <TabsContent value="products" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setAddProductOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Product
            </Button>
          </div>
          {productEligList.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Eligible</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {productEligList.map((pe) => (
                  <TableRow key={pe.aidProductEligibilityId}>
                    <TableCell className="font-medium">
                      {productMap.get(pe.productId) ?? pe.productId}
                    </TableCell>
                    <TableCell>
                      <Badge variant={pe.eligible ? 'default' : 'secondary'}>
                        {pe.eligible ? 'Yes' : 'No'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {pe.effectiveFrom ? format(new Date(pe.effectiveFrom), 'MMM dd, yyyy') : '—'}{' '}
                      →{' '}
                      {pe.effectiveTo
                        ? format(new Date(pe.effectiveTo), 'MMM dd, yyyy')
                        : 'ongoing'}
                    </TableCell>
                    <TableCell>{pe.source ? <StatusBadge status={pe.source} /> : '—'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => openEditProduct(pe)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" size="icon" className="size-8 text-red-600">
                              <Trash2 className="size-4" />
                            </Button>
                          }
                          description="Remove this product eligibility?"
                          onConfirm={() =>
                            deleteProductElig.mutate(pe.aidProductEligibilityId, {
                              onSuccess: () => toast.success('Removed'),
                            })
                          }
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-muted-foreground text-sm">No product eligibility configured.</p>
          )}
        </TabsContent>

        {/* Supermarkets Tab */}
        <TabsContent value="supermarkets" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setAddSupermarketOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Supermarket
            </Button>
          </div>
          {supermarketEligList.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supermarket</TableHead>
                  <TableHead>Eligible</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {supermarketEligList.map((se) => (
                  <TableRow key={se.aidSupermarketEligibilityId}>
                    <TableCell className="font-medium">
                      {supermarketMap.get(se.supermarketId) ?? se.supermarketId}
                    </TableCell>
                    <TableCell>
                      <Badge variant={se.eligible ? 'default' : 'secondary'}>
                        {se.eligible ? 'Yes' : 'No'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {se.effectiveFrom ? format(new Date(se.effectiveFrom), 'MMM dd, yyyy') : '—'}{' '}
                      →{' '}
                      {se.effectiveTo
                        ? format(new Date(se.effectiveTo), 'MMM dd, yyyy')
                        : 'ongoing'}
                    </TableCell>
                    <TableCell>{se.source ? <StatusBadge status={se.source} /> : '—'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => openEditSupermarket(se)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" size="icon" className="size-8 text-red-600">
                              <Trash2 className="size-4" />
                            </Button>
                          }
                          description="Remove this supermarket eligibility?"
                          onConfirm={() =>
                            deleteSupermarketElig.mutate(se.aidSupermarketEligibilityId, {
                              onSuccess: () => toast.success('Removed'),
                            })
                          }
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-muted-foreground text-sm">No supermarket eligibility configured.</p>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Product Eligibility Dialog */}
      <Dialog open={addProductOpen} onOpenChange={setAddProductOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Product Eligibility</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={selectedProductId} onValueChange={(v) => setSelectedProductId(v ?? '')}>
              <SelectTrigger>
                <SelectValue placeholder="Select a product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.productId} value={p.productId}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddProductOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddProduct}
                disabled={!selectedProductId || createProductElig.isPending}
              >
                Add
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Supermarket Eligibility Dialog */}
      <Dialog open={addSupermarketOpen} onOpenChange={setAddSupermarketOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Supermarket Eligibility</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select
              value={selectedSupermarketId}
              onValueChange={(v) => setSelectedSupermarketId(v ?? '')}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a supermarket" />
              </SelectTrigger>
              <SelectContent>
                {supermarkets.map((s) => (
                  <SelectItem key={s.supermarketId} value={s.supermarketId}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddSupermarketOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddSupermarket}
                disabled={!selectedSupermarketId || createSupermarketElig.isPending}
              >
                Add
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Eligibility Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Eligibility</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Eligible</Label>
                <Select
                  value={editTarget.eligible ? 'true' : 'false'}
                  onValueChange={(v) => setEditTarget({ ...editTarget, eligible: v === 'true' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Yes</SelectItem>
                    <SelectItem value="false">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Effective From</Label>
                <Input
                  type="date"
                  value={editTarget.effectiveFrom}
                  onChange={(e) => setEditTarget({ ...editTarget, effectiveFrom: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Effective To</Label>
                <Input
                  type="date"
                  value={editTarget.effectiveTo}
                  onChange={(e) => setEditTarget({ ...editTarget, effectiveTo: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleEditSave}
                  disabled={updateProductElig.isPending || updateSupermarketElig.isPending}
                >
                  Save
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
