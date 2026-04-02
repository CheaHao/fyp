'use client';

import { use, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ArrowLeft, Pencil, Trash2, TrendingUp, Package, BarChart3 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  ComposedChart,
  Legend,
} from 'recharts';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { StatusBadge } from '@/components/admin/status-badge';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/components/providers/auth-provider';
import { useProduct, useDeleteProduct } from '@/hooks/use-products';
import { useProductListings } from '@/hooks/use-retailers';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useDailyPriceHistory, useLatestPrediction } from '@/hooks/use-pricing';
import { formatPrice } from '@/lib/utils';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { isManager } = useAuth();

  const { data: productRes, isLoading, error } = useProduct(id);
  const product = productRes;

  const { data: listingsRes } = useProductListings({ productId: id, limit: 50 });
  const listings = listingsRes?.data ?? [];

  const { data: categoriesRes } = useCategories({ limit: 200 });
  const categories = categoriesRes?.data ?? [];
  const categoryName = product?.categoryId
    ? categories.find((c) => c.categoryId === product.categoryId)?.categoryName
    : null;

  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const supermarkets = supermarketsRes?.data ?? [];
  const supermarketMap = new Map(supermarkets.map((s) => [s.supermarketId, s.name]));

  // Get price history for the first listing (if any)
  const firstListingId = listings[0]?.productListingId;
  const thirtyDaysAgo = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  }, []);
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { data: priceHistoryRes } = useDailyPriceHistory({
    productListingId: firstListingId,
    startDate: thirtyDaysAgo,
    endDate: today,
  });
  const priceHistory = priceHistoryRes?.data ?? [];

  const { data: predictionRes } = useLatestPrediction(id);
  const prediction = predictionRes?.data;

  const deleteMutation = useDeleteProduct();

  function handleDelete() {
    deleteMutation.mutate(id, {
      onSuccess: (response: unknown) => {
        if (response && typeof response === 'object' && 'requestId' in response) {
          toast.success('Delete request submitted for manager approval');
        } else {
          toast.success('Product deleted');
          router.push('/admin/products');
        }
      },
      onError: () => toast.error('Failed to delete product'),
    });
  }

  // Chart data: daily price history (already sorted by date from API)
  const chartData = priceHistory
    .map((ph) => ({
      date: format(new Date(ph.date), 'MMM dd'),
      price: parseFloat(ph.price),
      rawDate: new Date(ph.date).getTime(),
    }))
    .filter((d) => !isNaN(d.price));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">
          {error ? `Error loading product: ${error.message}` : 'Product not found.'}
        </p>
        <Link href="/admin/products" className={buttonVariants({ variant: 'outline' })}>
          <ArrowLeft className="mr-2 size-4" />
          Back to Products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={product.name}
        description={[product.brand, categoryName].filter(Boolean).join(' · ') || undefined}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/admin/products" className={buttonVariants({ variant: 'outline' })}>
              <ArrowLeft className="mr-2 size-4" />
              Back
            </Link>
            <ConfirmDialog
              trigger={
                <Button variant="destructive" size="sm">
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </Button>
              }
              description={
                isManager
                  ? `This will permanently delete "${product.name}" and all associated data.`
                  : `This will submit a request to delete "${product.name}" for manager approval.`
              }
              confirmLabel={isManager ? 'Delete' : 'Submit Request'}
              onConfirm={handleDelete}
            />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Product Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="size-4" />
              Product Info
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={product.isActive ? 'active' : 'inactive'} />
                </dd>
              </div>
              <Separator />
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Category</dt>
                <dd>{categoryName ?? '—'}</dd>
              </div>
              <Separator />
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Brand</dt>
                <dd>{product.brand ?? '—'}</dd>
              </div>
              <Separator />
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Unit</dt>
                <dd>
                  {product.unitSize || product.unitLabel
                    ? `${product.unitSize ?? ''} ${product.unitLabel ?? ''}`.trim()
                    : '—'}
                </dd>
              </div>
              <Separator />
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Barcode</dt>
                <dd>
                  {product.barcode ? <code className="text-xs">{product.barcode}</code> : '—'}
                </dd>
              </div>
              <Separator />
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{format(new Date(product.createdAt), 'MMM dd, yyyy')}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Price History Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4" />
              Price History
            </CardTitle>
            <CardDescription>
              {firstListingId
                ? `Showing history for first listing · ${chartData.length} data points`
                : 'No listings linked to this product'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 11 }} />
                  <YAxis
                    className="text-xs"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => `RM${v.toFixed(2)}`}
                  />
                  <Tooltip
                    formatter={(value) => [formatPrice(Number(value)), 'Price']}
                    contentStyle={{
                      borderRadius: '8px',
                      fontSize: '13px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="price"
                    stroke="hsl(0, 72%, 38%)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground flex h-70 items-center justify-center text-sm">
                No price data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Latest Prediction */}
      {prediction && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="size-4" />
              Latest Price Prediction
            </CardTitle>
            <CardDescription>
              {prediction.modelName} v{prediction.modelVersion} · {prediction.horizonDays}-day
              horizon
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-muted-foreground text-xs">Base Price</p>
                <p className="text-lg font-semibold">
                  {formatPrice(parseFloat(prediction.basePrice))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Predicted</p>
                <p className="text-lg font-semibold">{formatPrice(parseFloat(prediction.yhat))}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Change</p>
                <p
                  className={`text-lg font-semibold ${parseFloat(prediction.pctChange) > 0 ? 'text-red-600' : 'text-green-600'}`}
                >
                  {parseFloat(prediction.pctChange) > 0 ? '+' : ''}
                  {parseFloat(prediction.pctChange).toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Target Date</p>
                <p className="text-lg font-semibold">
                  {format(new Date(prediction.targetDate), 'MMM dd, yyyy')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Linked Product Listings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Linked Product Listings ({listings.length})</CardTitle>
          <CardDescription>Product listings across different supermarkets</CardDescription>
        </CardHeader>
        <CardContent>
          {listings.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supermarket</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Pack</TableHead>
                  <TableHead>Barcode</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listings.map((l) => (
                  <TableRow key={l.productListingId}>
                    <TableCell className="font-medium">
                      {supermarketMap.get(l.supermarketId) ?? 'Unknown'}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs">{l.retailerSku ?? '—'}</code>
                    </TableCell>
                    <TableCell>
                      {l.packSize && l.packUnit ? `${l.packSize} ${l.packUnit}` : '—'}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs">{l.barcode ?? '—'}</code>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={l.isActive ? 'active' : 'inactive'} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-muted-foreground text-sm">No listings linked to this product.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
