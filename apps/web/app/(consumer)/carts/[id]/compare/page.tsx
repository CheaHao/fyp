'use client';

import { use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  ReceiptText,
  Trophy,
  XCircle,
} from 'lucide-react';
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
import type { CartComparisonStore } from '@/types';

type ComparisonItem = CartComparisonStore['items'][number];

const formatCurrency = (value: number) => `RM${value.toFixed(2)}`;

const formatMissingPreview = (missingItems: string[]) => {
  if (missingItems.length === 0) return 'All cart items are available here.';

  const preview = missingItems.slice(0, 2).join(', ');
  const remainingCount = missingItems.length - 2;

  return remainingCount > 0 ? `${preview} +${remainingCount} more` : preview;
};

export default function CartComparePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useCartComparison(id);

  const comparison = data?.data ?? data;
  const stores: CartComparisonStore[] = comparison?.stores ?? [];

  const validStores = stores.filter((store) => store.totalPrice > 0);
  const cheapestStore =
    validStores.length > 0
      ? validStores.reduce((min, store) => (store.totalPrice < min.totalPrice ? store : min))
      : null;
  const cheapestId = cheapestStore?.supermarketId ?? null;
  const cheapestTotal = cheapestStore?.totalPrice ?? null;

  const ranking = new Map(
    [...validStores]
      .sort((a, b) => a.totalPrice - b.totalPrice)
      .map((store, index) => [store.supermarketId, index + 1]),
  );

  const orderedStores = [...stores].sort((a, b) => {
    const aRank = ranking.get(a.supermarketId) ?? Number.MAX_SAFE_INTEGER;
    const bRank = ranking.get(b.supermarketId) ?? Number.MAX_SAFE_INTEGER;
    return aRank - bRank || a.supermarketName.localeCompare(b.supermarketName);
  });

  const totalRequiredItems = orderedStores.reduce(
    (max, store) => Math.max(max, store.items.length, store.itemCount + store.missingItems.length),
    0,
  );

  const itemMap = new Map<string, ComparisonItem>();
  orderedStores.forEach((store) => {
    store.items.forEach((item) => {
      if (!itemMap.has(item.productId)) itemMap.set(item.productId, item);
    });
  });
  const comparisonItems = Array.from(itemMap.values());

  const getItemPrices = (item: ComparisonItem) => {
    const prices = orderedStores.map((store) => {
      const storeItem = store.items.find((entry) => entry.productId === item.productId);
      return {
        supermarketId: store.supermarketId,
        supermarketName: store.supermarketName,
        subtotal: storeItem?.subtotal ?? null,
        available: storeItem?.available ?? false,
      };
    });

    const validPrices = prices.filter(
      (price): price is typeof price & { subtotal: number } =>
        price.available && price.subtotal !== null,
    );
    const cheapestSubtotal =
      validPrices.length > 0 ? Math.min(...validPrices.map((price) => price.subtotal)) : null;

    return { prices, cheapestSubtotal };
  };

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
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to cart
        </Link>
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No comparison data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href={`/carts/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to cart
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Price Comparison</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          Compare total costs across supermarkets and see which basket is the easiest to complete.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {orderedStores.map((store) => {
          const isCheapest = store.supermarketId === cheapestId;
          const hasQuote = store.itemCount > 0 || store.totalPrice > 0;
          const missingCount = store.missingItems.length;
          const coverageBase =
            totalRequiredItems > 0 ? totalRequiredItems : store.itemCount + missingCount;
          const coveragePercent =
            coverageBase > 0 ? Math.round((store.itemCount / coverageBase) * 100) : 0;
          const rank = ranking.get(store.supermarketId);
          const delta = cheapestTotal !== null ? Math.max(store.totalPrice - cheapestTotal, 0) : 0;

          return (
            <Card
              key={store.supermarketId}
              className={cn(
                'rounded-3xl border border-border/70 bg-card/95 shadow-sm',
                isCheapest &&
                  'border-green-500/40 bg-gradient-to-br from-green-50 via-background to-card ring-1 ring-green-500/15 dark:from-green-950/30 dark:via-card dark:to-card',
              )}
            >
              <CardContent className="space-y-4 pt-5 pb-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {rank ? (
                        <Badge
                          variant={isCheapest ? 'default' : 'outline'}
                          className={cn(
                            isCheapest && 'bg-green-600 text-white hover:bg-green-600',
                            !isCheapest && 'border-border/80 bg-background/70',
                          )}
                        >
                          {isCheapest ? 'Best price' : `#${rank}`}
                        </Badge>
                      ) : null}
                      {missingCount === 0 ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        >
                          Full basket
                        </Badge>
                      ) : null}
                    </div>

                    <div>
                      <h3 className="text-base font-semibold tracking-tight">
                        {store.supermarketName}
                      </h3>
                      <p className="mt-1 text-3xl font-semibold tracking-tight">
                        {hasQuote ? formatCurrency(store.totalPrice) : 'No quote'}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {isCheapest
                          ? 'Lowest total currently available for this cart.'
                          : cheapestTotal !== null && hasQuote
                            ? `${formatCurrency(delta)} more than the cheapest basket.`
                            : 'No priced items matched in this basket.'}
                      </p>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'flex size-11 shrink-0 items-center justify-center rounded-2xl border',
                      isCheapest
                        ? 'border-green-500/30 bg-green-500/12 text-green-700 dark:text-green-300'
                        : 'border-border/80 bg-muted/60 text-muted-foreground',
                    )}
                  >
                    {isCheapest ? <Trophy className="size-5" /> : <ReceiptText className="size-5" />}
                  </div>
                </div>

                <div className="rounded-2xl border border-border/70 bg-muted/35 p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    <span>Basket coverage</span>
                    <span>{coveragePercent}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-background/80">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        isCheapest ? 'bg-green-600' : 'bg-primary/85',
                      )}
                      style={{ width: `${coveragePercent}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        Available
                      </p>
                      <p className="mt-1 font-semibold">
                        {store.itemCount}/{coverageBase} items
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                        Missing
                      </p>
                      <p className="mt-1 font-semibold">
                        {missingCount === 0 ? 'None' : `${missingCount} items`}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={cn(
                    'rounded-2xl px-3 py-2 text-xs leading-5',
                    missingCount === 0
                      ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-500/10 text-amber-900 dark:text-amber-200',
                  )}
                >
                  <div className="flex items-start gap-2">
                    {missingCount === 0 ? (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                    ) : (
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
                    )}
                    <p>
                      {missingCount === 0
                        ? 'All items in your cart can be completed here.'
                        : `Missing: ${formatMissingPreview(store.missingItems)}`}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="rounded-3xl border border-border/70 shadow-sm md:hidden">
        <CardHeader className="border-b border-border/70">
          <CardTitle className="text-base">Item Breakdown</CardTitle>
          <p className="text-sm text-muted-foreground">
            Scan each item card to see the cheapest matching store on mobile.
          </p>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {comparisonItems.map((item) => {
            const { prices, cheapestSubtotal } = getItemPrices(item);

            return (
              <div
                key={item.productId}
                className="rounded-2xl border border-border/70 bg-muted/20 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium leading-5">{item.productName}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                      Qty {item.quantity}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {prices.map((price) => {
                    const isLowest = price.available && price.subtotal === cheapestSubtotal;

                    return (
                      <div
                        key={price.supermarketId}
                        className={cn(
                          'flex items-center justify-between rounded-xl border px-3 py-2',
                          isLowest
                            ? 'border-green-500/30 bg-green-50/70 dark:bg-green-950/20'
                            : 'border-border/70 bg-background/80',
                        )}
                      >
                        <div className="min-w-0 pr-3">
                          <p className="truncate text-sm font-medium">{price.supermarketName}</p>
                          {isLowest ? (
                            <p className="text-[11px] uppercase tracking-[0.12em] text-green-700 dark:text-green-300">
                              Lowest for this item
                            </p>
                          ) : null}
                        </div>

                        {price.available && price.subtotal !== null ? (
                          <span
                            className={cn(
                              'shrink-0 text-sm font-semibold',
                              isLowest && 'text-green-700 dark:text-green-300',
                            )}
                          >
                            {formatCurrency(price.subtotal)}
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                            <XCircle className="size-3" />
                            Unavailable
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="hidden rounded-3xl border border-border/70 shadow-sm md:flex">
        <CardHeader>
          <CardTitle className="text-base">Item Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px]">Product</TableHead>
                <TableHead className="text-center">Qty</TableHead>
                {orderedStores.map((store) => (
                  <TableHead key={store.supermarketId} className="min-w-[132px] text-right">
                    {store.supermarketName}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {comparisonItems.map((item) => {
                const { prices, cheapestSubtotal } = getItemPrices(item);

                return (
                  <TableRow key={item.productId}>
                    <TableCell className="font-medium text-sm">{item.productName}</TableCell>
                    <TableCell className="text-center">{item.quantity}</TableCell>
                    {prices.map((price) => (
                      <TableCell key={price.supermarketId} className="text-right">
                        {price.available && price.subtotal !== null ? (
                          <span
                            className={
                              price.subtotal === cheapestSubtotal
                                ? 'font-bold text-green-600'
                                : undefined
                            }
                          >
                            {formatCurrency(price.subtotal)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-end gap-1 text-muted-foreground">
                            <XCircle className="size-3" />
                            N/A
                          </span>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              <TableRow className="border-t-2 font-bold">
                <TableCell>Total</TableCell>
                <TableCell />
                {orderedStores.map((store) => (
                  <TableCell key={store.supermarketId} className="text-right">
                    <span className={store.supermarketId === cheapestId ? 'text-green-600' : ''}>
                      {formatCurrency(store.totalPrice)}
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
