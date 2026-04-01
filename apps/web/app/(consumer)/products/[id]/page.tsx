'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, TrendingDown, TrendingUp, Minus, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useProduct } from '@/hooks/use-products';
import { useProductListings } from '@/hooks/use-retailers';
import { useCurrentPrices } from '@/hooks/use-pricing';
import { useLatestPrediction } from '@/hooks/use-pricing';
import { useCategories } from '@/hooks/use-categories';
import { formatPrice } from '@/lib/utils';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: productRes, isLoading: productLoading } = useProduct(id);
  const { data: listingsRes, isLoading: listingsLoading } = useProductListings({
    productId: id,
    page: 1,
    limit: 50,
  });
  const { data: pricesRes, isLoading: pricesLoading } = useCurrentPrices({
    productId: id,
    page: 1,
    limit: 50,
  });
  const { data: predictionRes } = useLatestPrediction(id);
  const { data: categoriesData } = useCategories({ page: 1, limit: 50 });

  const product = productRes?.data;
  const listings = listingsRes?.data ?? [];
  const prices = pricesRes?.data ?? [];
  const prediction = predictionRes?.data;
  const categories = categoriesData?.data ?? [];
  const categoryName = categories.find((c) => c.categoryId === product?.categoryId)?.categoryName;

  const isLoading = productLoading || listingsLoading || pricesLoading;

  // Build price comparison: merge listings with their current prices
  const priceComparison = listings
    .map((listing) => {
      const price = prices.find((p) => p.productListingId === listing.productListingId);
      return {
        listingId: listing.productListingId,
        supermarketName: price?.supermarketName ?? 'Unknown',
        price: price ? parseFloat(price.price) : null,
        unitPrice: price?.unitPrice ? parseFloat(price.unitPrice) : null,
        unitPriceUnit: price?.unitPriceUnit,
        observedAt: price?.observedAt,
        sourceUrl: listing.sourceUrl,
      };
    })
    .filter((item) => item.price !== null)
    .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));

  const cheapest = priceComparison[0]?.price;
  const mostExpensive =
    priceComparison.length > 1 ? priceComparison[priceComparison.length - 1]?.price : null;
  const savingsAmount = cheapest != null && mostExpensive != null ? mostExpensive - cheapest : null;

  // Prediction info
  const pctChange = prediction ? parseFloat(prediction.pctChange) : null;
  const predictedPrice = prediction ? parseFloat(prediction.yhat) : null;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-5 w-40" />
        <div className="grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-square rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-5 w-1/4" />
            <Skeleton className="h-10 w-1/3" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <p className="text-muted-foreground">Product not found.</p>
        <Button variant="link" asChild className="mt-2">
          <Link href="/browse">Back to browsing</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/browse" className="hover:text-foreground">
          Products
        </Link>
        <span>/</span>
        {categoryName && (
          <>
            <Link
              href={`/browse?categoryId=${product.categoryId}`}
              className="hover:text-foreground"
            >
              {categoryName}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        {/* Left — product visual */}
        <div>
          <div className="flex aspect-square items-center justify-center rounded-lg border border-border bg-muted">
            <span className="font-display text-7xl text-muted-foreground/30">
              {product.name.charAt(0).toUpperCase()}
            </span>
          </div>
        </div>

        {/* Right — product info */}
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {product.name}
          </h1>

          {/* Meta */}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {product.brand && <span>{product.brand}</span>}
            {product.brand && product.unitLabel && <span className="text-border">·</span>}
            {product.unitLabel && (
              <span>
                {product.unitSize} {product.unitLabel}
              </span>
            )}
            {categoryName && (
              <>
                <span className="text-border">·</span>
                <Link
                  href={`/browse?categoryId=${product.categoryId}`}
                  className="hover:text-foreground"
                >
                  {categoryName}
                </Link>
              </>
            )}
          </div>

          {/* Best price */}
          {cheapest != null && (
            <div className="mt-6">
              <p className="text-sm text-muted-foreground">Lowest price</p>
              <p className="mt-0.5 text-3xl font-bold tracking-tight text-primary">
                {formatPrice(cheapest)}
              </p>
              {priceComparison[0]?.supermarketName && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  at {priceComparison[0].supermarketName}
                </p>
              )}
              {savingsAmount != null && savingsAmount > 0 && (
                <p className="mt-1 text-sm font-medium text-green-600 dark:text-green-400">
                  Save up to {formatPrice(savingsAmount)} by comparing stores
                </p>
              )}
            </div>
          )}

          {/* Price prediction */}
          {pctChange != null && predictedPrice != null && (
            <div className="mt-4 rounded-lg border border-border bg-card p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                7-Day Price Forecast
              </p>
              <div className="mt-1 flex items-center gap-2">
                {pctChange < -1 ? (
                  <TrendingDown className="size-4 text-green-600 dark:text-green-400" />
                ) : pctChange > 1 ? (
                  <TrendingUp className="size-4 text-red-500" />
                ) : (
                  <Minus className="size-4 text-muted-foreground" />
                )}
                <span className="text-sm font-medium">{formatPrice(predictedPrice)}</span>
                <span
                  className={`text-sm font-medium ${
                    pctChange < -1
                      ? 'text-green-600 dark:text-green-400'
                      : pctChange > 1
                        ? 'text-red-500'
                        : 'text-muted-foreground'
                  }`}
                >
                  ({pctChange > 0 ? '+' : ''}
                  {pctChange.toFixed(1)}%)
                </span>
              </div>
              {prediction?.targetDate && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Predicted for{' '}
                  {new Date(prediction.targetDate).toLocaleDateString('en-MY', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
          )}

          {/* Price comparison table */}
          {priceComparison.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-3 text-base font-semibold">Price Comparison</h2>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                        Supermarket
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                        Price
                      </th>
                      <th className="hidden px-3 py-2 text-right font-medium text-muted-foreground sm:table-cell">
                        Unit Price
                      </th>
                      <th className="hidden px-3 py-2 text-right font-medium text-muted-foreground md:table-cell">
                        Updated
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceComparison.map((item, i) => (
                      <tr
                        key={item.listingId}
                        className={`border-b border-border last:border-b-0 ${
                          i === 0 ? 'bg-green-50/50 dark:bg-green-950/20' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{item.supermarketName}</span>
                            {i === 0 && (
                              <Badge variant="default" className="h-4 text-[10px]">
                                Cheapest
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span className={i === 0 ? 'font-semibold text-primary' : 'font-medium'}>
                            {item.price != null ? formatPrice(item.price) : '—'}
                          </span>
                        </td>
                        <td className="hidden px-3 py-2.5 text-right text-muted-foreground sm:table-cell">
                          {item.unitPrice != null
                            ? `${formatPrice(item.unitPrice)}${item.unitPriceUnit ? `/${item.unitPriceUnit}` : ''}`
                            : '—'}
                        </td>
                        <td className="hidden px-3 py-2.5 text-right text-xs text-muted-foreground md:table-cell">
                          {item.observedAt
                            ? new Date(item.observedAt).toLocaleDateString('en-MY', {
                                day: 'numeric',
                                month: 'short',
                              })
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* No prices */}
          {!isLoading && priceComparison.length === 0 && (
            <div className="mt-6 rounded-lg border border-border bg-muted/50 p-6 text-center">
              <p className="text-sm text-muted-foreground">
                No price data available for this product yet.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Back link */}
      <div className="mt-8">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/browse">
            <ArrowLeft className="mr-1 size-4" />
            Back to products
          </Link>
        </Button>
      </div>
    </div>
  );
}
