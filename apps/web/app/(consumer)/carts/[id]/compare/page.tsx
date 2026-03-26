'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCartComparison } from '@/hooks/use-carts';

export default function CartComparePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useCartComparison(id);

  const comparison = data?.data ?? data;
  const stores = (comparison as any)?.stores ?? [];

  // Find cheapest
  const validStores = stores.filter((s: any) => s.totalPrice > 0);
  const cheapestId =
    validStores.length > 0
      ? validStores.reduce(
          (min: any, s: any) => (s.totalPrice < min.totalPrice ? s : min),
          validStores[0],
        )?.supermarketId
      : null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (stores.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href={`/carts/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          Back to cart
        </Link>
        <div className="text-center py-16">
          <p className="text-muted-foreground">No comparison data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href={`/carts/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to cart
      </Link>

      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Price Comparison</h1>
        <p className="text-muted-foreground text-sm md:text-base mt-1">
          Compare total costs across supermarkets
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stores.map((store: any) => (
          <Card
            key={store.supermarketId}
            className={cn(
              'rounded-2xl shadow-sm',
              store.supermarketId === cheapestId
                ? 'border-green-500/50 bg-green-50/50 dark:bg-green-950/20 ring-1 ring-green-500/20'
                : '',
            )}
          >
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-medium text-sm">{store.supermarketName}</h3>
                  <p className="text-2xl font-bold mt-1">RM{store.totalPrice.toFixed(2)}</p>
                </div>
                {store.supermarketId === cheapestId && (
                  <Badge variant="default" className="bg-green-600">
                    Cheapest
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {store.itemCount} items available
                {store.missingItems.length > 0 && ` · ${store.missingItems.length} missing`}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Item Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[200px]">Product</TableHead>
                <TableHead className="text-center">Qty</TableHead>
                {stores.map((s: any) => (
                  <TableHead key={s.supermarketId} className="text-right min-w-[120px]">
                    {s.supermarketName}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores[0]?.items?.map((item: any) => {
                const prices = stores.map((s: any) => {
                  const sItem = s.items.find((i: any) => i.productId === item.productId);
                  return {
                    supermarketId: s.supermarketId,
                    subtotal: sItem?.subtotal,
                    available: sItem?.available ?? false,
                  };
                });
                const validPrices = prices.filter((p: any) => p.subtotal !== null && p.available);
                const cheapestSubtotal =
                  validPrices.length > 0
                    ? Math.min(...validPrices.map((p: any) => p.subtotal))
                    : null;

                return (
                  <TableRow key={item.productId}>
                    <TableCell className="font-medium text-sm">{item.productName}</TableCell>
                    <TableCell className="text-center">{item.quantity}</TableCell>
                    {prices.map((p: any) => (
                      <TableCell key={p.supermarketId} className="text-right">
                        {p.available && p.subtotal !== null ? (
                          <span
                            className={
                              p.subtotal === cheapestSubtotal ? 'font-bold text-green-600' : ''
                            }
                          >
                            RM{p.subtotal.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground flex items-center justify-end gap-1">
                            <XCircle className="size-3" /> N/A
                          </span>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              {/* Totals row */}
              <TableRow className="font-bold border-t-2">
                <TableCell>Total</TableCell>
                <TableCell />
                {stores.map((s: any) => (
                  <TableCell key={s.supermarketId} className="text-right">
                    <span className={s.supermarketId === cheapestId ? 'text-green-600' : ''}>
                      RM{s.totalPrice.toFixed(2)}
                    </span>
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
