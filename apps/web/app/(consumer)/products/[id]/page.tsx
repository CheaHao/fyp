'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bell, Tag, Package, BarChart3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useProduct } from '@/hooks/use-products';
import { useCurrentPrices } from '@/hooks/use-pricing';
import { usePricePredictions, usePriceHistories } from '@/hooks/use-pricing';
import { useProductListings } from '@/hooks/use-retailers';
import { PriceHistoryChart } from '@/components/consumer/price-history-chart';
import { PricePredictionCard } from '@/components/consumer/price-prediction-card';
import { AddToCartDialog } from '@/components/consumer/add-to-cart-dialog';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const { data: productRes, isLoading: productLoading } = useProduct(id);
  const { data: pricesRes, isLoading: pricesLoading } = useCurrentPrices({
    productId: id,
    limit: 50,
  });
  const { data: predictionsRes } = usePricePredictions(id);
  const { data: listingsRes } = useProductListings({ productId: id, limit: 50 });

  const product = productRes?.data;
  const prices = pricesRes?.data ?? [];
  const predictions = predictionsRes?.data ?? [];
  const listings = listingsRes?.data ?? [];

  // Get the first listing for price history (most representative)
  const firstListingId = listings[0]?.productListingId;
  const { data: historyRes } = usePriceHistories({
    productListingId: firstListingId,
    limit: 100,
  });
  const histories = historyRes?.data ?? [];

  if (productLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-32" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Product not found</p>
        <Link href="/search" className="text-sm text-primary hover:underline mt-2 inline-block">
          Back to search
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link
        href="/search"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to search
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{product.name}</h1>
          <div className="flex items-center gap-2 flex-wrap">
            {product.brand && (
              <Badge variant="secondary">
                <Tag className="size-3 mr-1" />
                {product.brand}
              </Badge>
            )}
            {product.unitLabel && product.unitSize && (
              <Badge variant="outline">
                <Package className="size-3 mr-1" />
                {product.unitLabel} {product.unitSize}
              </Badge>
            )}
            {product.barcode && (
              <Badge variant="outline">
                <BarChart3 className="size-3 mr-1" />
                {product.barcode}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <AddToCartDialog productId={id} productName={product.name} />
          <Link href={`/alerts?productId=${id}`}>
            <Button variant="outline" size="sm">
              <Bell className="size-4 mr-1.5" />
              Set Alert
            </Button>
          </Link>
        </div>
      </div>

      {/* Current Prices */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Current Prices</CardTitle>
        </CardHeader>
        <CardContent>
          {pricesLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : prices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No current prices available</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supermarket</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Observed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prices
                  .slice()
                  .sort((a, b) => Number(a.price) - Number(b.price))
                  .map((price, idx) => (
                    <TableRow key={price.currentPriceId}>
                      <TableCell className="font-medium">
                        {price.supermarketName ?? 'Unknown'}
                        {idx === 0 && (
                          <Badge variant="default" className="ml-2 text-[10px]">
                            Cheapest
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">
                        RM{Number(price.price).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {price.unitPrice
                          ? `RM${Number(price.unitPrice).toFixed(2)}/${price.unitPriceUnit ?? 'unit'}`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {new Date(price.observedAt).toLocaleDateString('en-MY')}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Charts grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <PriceHistoryChart data={histories} />
        <PricePredictionCard predictions={predictions} historyCount={histories.length} />
      </div>
    </div>
  );
}
