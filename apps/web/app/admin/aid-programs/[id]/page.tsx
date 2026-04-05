'use client';

import { use, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Package,
  Store,
  Pencil,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { UserRole } from '@valuetrack/shared-types';

import { PageHeader } from '@/components/admin/page-header';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button, buttonVariants } from '@/components/ui/button';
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
import { useCategories } from '@/hooks/use-categories';
import { useAuth } from '@/components/providers/auth-provider';

export default function AidProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const { hasMinRole: checkRole } = useAuth();
  const isManager = checkRole(UserRole.MANAGER);

  const { data: programRes, isLoading } = useAidProgram(id);
  const program = programRes;

  const { data: productElig } = useAidProductEligibility(id);
  const { data: supermarketElig } = useAidSupermarketEligibility(id);

  const productEligList = productElig ?? [];
  const supermarketEligList = supermarketElig ?? [];

  const createProductElig = useCreateAidProductEligibility(id);
  const updateProductElig = useUpdateAidProductEligibility(id);
  const deleteProductElig = useDeleteAidProductEligibility(id);
  const createSupermarketElig = useCreateAidSupermarketEligibility(id);
  const updateSupermarketElig = useUpdateAidSupermarketEligibility(id);
  const deleteSupermarketElig = useDeleteAidSupermarketEligibility(id);
  const syncSara = useSyncSara(id);

  const { data: productsRes } = useProducts({ limit: 20000 });
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const { data: categoriesRes } = useCategories({ limit: 200 });
  const products = productsRes?.data ?? [];
  const supermarkets = supermarketsRes?.data ?? [];
  const categories = categoriesRes?.data ?? [];

  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p])), [products]);
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c.categoryName])),
    [categories],
  );
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );

  function getProductDisplayName(productId: string, productName?: string | null) {
    return productName?.trim() || productMap.get(productId)?.name?.trim() || '';
  }

  // ─── Table filters ─────────────────────────────────────────────────────
  const [filterProductSearch, setFilterProductSearch] = useState('');
  const [filterProductCategory, setFilterProductCategory] = useState('');
  const [filterProductEligibility, setFilterProductEligibility] = useState('all');

  const filteredProductEligList = useMemo(() => {
    return productEligList.filter((pe) => {
      const product = productMap.get(pe.productId);
      const name = getProductDisplayName(pe.productId, pe.productName);
      const catId = product?.categoryId ?? '';
      if (filterProductSearch && !name.toLowerCase().includes(filterProductSearch.toLowerCase()))
        return false;
      if (filterProductCategory && catId !== filterProductCategory) return false;
      if (filterProductEligibility === 'eligible' && !pe.eligible) return false;
      if (filterProductEligibility === 'ineligible' && pe.eligible) return false;
      return true;
    });
  }, [
    productEligList,
    productMap,
    filterProductSearch,
    filterProductCategory,
    filterProductEligibility,
  ]);

  const addedProductIds = useMemo(
    () => new Set(productEligList.map((pe) => pe.productId)),
    [productEligList],
  );
  const addedSupermarketIds = useMemo(
    () => new Set(supermarketEligList.map((se) => se.supermarketId)),
    [supermarketEligList],
  );

  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addSupermarketOpen, setAddSupermarketOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSupermarketId, setSelectedSupermarketId] = useState('');
  const [addEligible, setAddEligible] = useState(true);
  const [addEffectiveFrom, setAddEffectiveFrom] = useState('');
  const [addEffectiveTo, setAddEffectiveTo] = useState('');

  // Add-product dialog search/filter
  const [addCategoryFilter, setAddCategoryFilter] = useState('');
  const [addProductSearch, setAddProductSearch] = useState('');

  const availableProducts = useMemo(() => {
    return products.filter((p) => {
      if (addedProductIds.has(p.productId)) return false;
      if (addCategoryFilter && p.categoryId !== addCategoryFilter) return false;
      if (addProductSearch && !p.name.toLowerCase().includes(addProductSearch.toLowerCase()))
        return false;
      return true;
    });
  }, [products, addedProductIds, addCategoryFilter, addProductSearch]);
  const availableSupermarkets = useMemo(
    () => supermarkets.filter((s) => !addedSupermarketIds.has(s.supermarketId)),
    [supermarkets, addedSupermarketIds],
  );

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
    let result: unknown;
    if (editTarget.type === 'product') {
      result = await updateProductElig.mutateAsync({
        eligibilityId: editTarget.eligibilityId,
        data,
      });
    } else {
      result = await updateSupermarketElig.mutateAsync({
        eligibilityId: editTarget.eligibilityId,
        data,
      });
    }
    if (result && typeof result === 'object' && 'requestId' in result) {
      toast.success('Approval request submitted for review', {
        icon: <ShieldCheck className="size-4" />,
      });
    } else {
      toast.success('Eligibility updated');
    }
    setEditOpen(false);
    setEditTarget(null);
  }

  function openAddProduct() {
    setSelectedProductId('');
    setAddEligible(true);
    setAddEffectiveFrom('');
    setAddEffectiveTo('');
    setAddCategoryFilter('');
    setAddProductSearch('');
    setAddProductOpen(true);
  }

  function openAddSupermarket() {
    setSelectedSupermarketId('');
    setAddEligible(true);
    setAddEffectiveFrom('');
    setAddEffectiveTo('');
    setAddSupermarketOpen(true);
  }

  async function handleAddProduct() {
    if (!selectedProductId) return;
    const result = await createProductElig.mutateAsync({
      productId: selectedProductId,
      eligible: addEligible,
      effectiveFrom: addEffectiveFrom || undefined,
      effectiveTo: addEffectiveTo || undefined,
    });
    if (result && typeof result === 'object' && 'requestId' in result) {
      toast.success('Approval request submitted for review', {
        icon: <ShieldCheck className="size-4" />,
      });
    } else {
      toast.success('Product eligibility added');
    }
    setAddProductOpen(false);
  }

  async function handleAddSupermarket() {
    if (!selectedSupermarketId) return;
    const result = await createSupermarketElig.mutateAsync({
      supermarketId: selectedSupermarketId,
      eligible: addEligible,
      effectiveFrom: addEffectiveFrom || undefined,
      effectiveTo: addEffectiveTo || undefined,
    });
    if (result && typeof result === 'object' && 'requestId' in result) {
      toast.success('Approval request submitted for review', {
        icon: <ShieldCheck className="size-4" />,
      });
    } else {
      toast.success('Supermarket eligibility added');
    }
    setAddSupermarketOpen(false);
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
        <Link href="/admin/aid-programs" className={buttonVariants({ variant: 'outline' })}>
          <ArrowLeft className="mr-2 size-4" />
          Back
        </Link>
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
            <Link href="/admin/aid-programs" className={buttonVariants({ variant: 'outline' })}>
              <ArrowLeft className="mr-2 size-4" />
              Back
            </Link>
            <Button variant="outline" onClick={handleSync} disabled={syncSara.isPending}>
              <RefreshCw className="mr-2 size-4" />
              {syncSara.isPending ? 'Syncing…' : 'Sync SARA'}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Eligible Products</CardDescription>
            <CardTitle className="text-2xl">
              {productEligList.filter((p) => p.eligible).length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-xs">
              {productEligList.length} total configured
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Eligible Supermarkets</CardDescription>
            <CardTitle className="text-2xl">
              {supermarketEligList.filter((s) => s.eligible).length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-xs">
              {supermarketEligList.length} total configured
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Created</CardDescription>
            <CardTitle className="text-lg font-medium">
              {format(new Date(program.createdAt), 'MMM dd, yyyy')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-xs">Program creation date</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="products" orientation="horizontal" className="flex-col space-y-4">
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
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-45 flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                placeholder="Search products…"
                value={filterProductSearch}
                onChange={(e) => setFilterProductSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select
              value={filterProductCategory || '_all'}
              onValueChange={(v) => setFilterProductCategory(v === '_all' ? '' : (v ?? ''))}
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Categories">
                  {filterProductCategory
                    ? (categoryMap.get(filterProductCategory) ?? 'All Categories')
                    : 'All Categories'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">All Categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filterProductEligibility}
              onValueChange={(v) => setFilterProductEligibility(v ?? 'all')}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All Eligibility">
                  {filterProductEligibility === 'eligible'
                    ? 'Eligible'
                    : filterProductEligibility === 'ineligible'
                      ? 'Ineligible'
                      : 'All Eligibility'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Eligibility</SelectItem>
                <SelectItem value="eligible">Eligible</SelectItem>
                <SelectItem value="ineligible">Ineligible</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={openAddProduct}
              className="ml-auto shrink-0"
            >
              <Plus className="mr-2 size-4" />
              {isManager ? 'Add Product' : 'Request Add Product'}
            </Button>
          </div>

          {filteredProductEligList.length > 0 ? (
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
                {filteredProductEligList.map((pe) => (
                  <TableRow key={pe.aidProductEligibilityId}>
                    <TableCell className="font-medium">
                      {getProductDisplayName(pe.productId, pe.productName)}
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
                          description={
                            isManager
                              ? 'Remove this product eligibility?'
                              : 'Request removal of this product eligibility?'
                          }
                          onConfirm={() =>
                            deleteProductElig.mutate(pe.aidProductEligibilityId, {
                              onSuccess: (result) => {
                                if (result && typeof result === 'object' && 'requestId' in result) {
                                  toast.success('Approval request submitted for review');
                                } else {
                                  toast.success('Removed');
                                }
                              },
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
            <p className="text-muted-foreground text-sm">
              {productEligList.length === 0
                ? 'No product eligibility configured.'
                : 'No products match the current filters.'}
            </p>
          )}
        </TabsContent>

        {/* Supermarkets Tab */}
        <TabsContent value="supermarkets" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={openAddSupermarket}>
              <Plus className="mr-2 size-4" />
              {isManager ? 'Add Supermarket' : 'Request Add Supermarket'}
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
                          description={
                            isManager
                              ? 'Remove this supermarket eligibility?'
                              : 'Request removal of this supermarket eligibility?'
                          }
                          onConfirm={() =>
                            deleteSupermarketElig.mutate(se.aidSupermarketEligibilityId, {
                              onSuccess: (result) => {
                                if (result && typeof result === 'object' && 'requestId' in result) {
                                  toast.success('Approval request submitted for review');
                                } else {
                                  toast.success('Removed');
                                }
                              },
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Product Eligibility</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={addCategoryFilter || '_all'}
                  onValueChange={(v) => {
                    setAddCategoryFilter(v === '_all' ? '' : (v ?? ''));
                    setSelectedProductId('');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="all">
                      {addCategoryFilter ? (categoryMap.get(addCategoryFilter) ?? 'all') : 'all'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_all">all</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.categoryId} value={c.categoryId}>
                        {c.categoryName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Search product</Label>
                <div className="relative">
                  <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                  <Input
                    placeholder="Type to search…"
                    value={addProductSearch}
                    onChange={(e) => {
                      setAddProductSearch(e.target.value);
                      setSelectedProductId('');
                    }}
                    className="pl-8"
                  />
                </div>
              </div>
            </div>

            <div className="max-h-52 space-y-0.5 overflow-y-auto rounded-md border p-1">
              {availableProducts.length === 0 ? (
                <p className="text-muted-foreground px-2 py-4 text-center text-sm">
                  {products.length === 0 ? 'Loading…' : 'No matching products'}
                </p>
              ) : (
                availableProducts.slice(0, 100).map((p) => (
                  <button
                    key={p.productId}
                    type="button"
                    className={`w-full rounded px-3 py-2 text-left text-sm transition-colors ${
                      selectedProductId === p.productId
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-accent'
                    }`}
                    onClick={() => setSelectedProductId(p.productId)}
                  >
                    {p.name}
                  </button>
                ))
              )}
              {availableProducts.length > 100 && (
                <p className="text-muted-foreground px-2 py-1 text-center text-xs">
                  Showing 100 of {availableProducts.length} — refine your search.
                </p>
              )}
            </div>

            {selectedProductId && (
              <p className="text-sm">
                <span className="text-muted-foreground">Selected: </span>
                <span className="font-medium">{productMap.get(selectedProductId)?.name ?? ''}</span>
              </p>
            )}

            <div className="space-y-2">
              <Label>Eligible</Label>
              <Select
                value={addEligible ? 'true' : 'false'}
                onValueChange={(v) => setAddEligible(v === 'true')}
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Effective From</Label>
                <Input
                  type="date"
                  value={addEffectiveFrom}
                  onChange={(e) => setAddEffectiveFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Effective To</Label>
                <Input
                  type="date"
                  value={addEffectiveTo}
                  onChange={(e) => setAddEffectiveTo(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddProductOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddProduct}
                disabled={!selectedProductId || createProductElig.isPending}
              >
                {isManager ? 'Add' : 'Request'}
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
            <div className="space-y-2">
              <Label>Supermarket</Label>
              <Select
                value={selectedSupermarketId}
                onValueChange={(v) => setSelectedSupermarketId(v ?? '')}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a supermarket" />
                </SelectTrigger>
                <SelectContent>
                  {availableSupermarkets.length === 0 ? (
                    <div className="text-muted-foreground px-3 py-2 text-sm">
                      All supermarkets already added
                    </div>
                  ) : (
                    availableSupermarkets.map((s) => (
                      <SelectItem key={s.supermarketId} value={s.supermarketId}>
                        {s.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Eligible</Label>
              <Select
                value={addEligible ? 'true' : 'false'}
                onValueChange={(v) => setAddEligible(v === 'true')}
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Effective From</Label>
                <Input
                  type="date"
                  value={addEffectiveFrom}
                  onChange={(e) => setAddEffectiveFrom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Effective To</Label>
                <Input
                  type="date"
                  value={addEffectiveTo}
                  onChange={(e) => setAddEffectiveTo(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddSupermarketOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAddSupermarket}
                disabled={!selectedSupermarketId || createSupermarketElig.isPending}
              >
                {isManager ? 'Add' : 'Request'}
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
                  {isManager ? 'Save' : 'Request'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
