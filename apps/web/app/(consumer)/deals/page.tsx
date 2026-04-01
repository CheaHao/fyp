'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeaturedProducts } from '@/hooks/use-search';
import { formatPrice } from '@/lib/utils';

export default function DealsPage() {
  const { data, isLoading } = useFeaturedProducts(48);
  const products = data?.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">Best Deals</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Products sorted by lowest price across all supermarkets
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {isLoading
          ? Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="aspect-square rounded-lg" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))
          : products.map((product) => (
              <Link
                key={product.productId}
                href={`/products/${product.productId}`}
                className="group flex flex-col rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/30"
              >
                <div className="mb-3 flex aspect-square items-center justify-center rounded-md bg-muted">
                  <span className="text-3xl text-muted-foreground/40">
                    {product.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <p className="line-clamp-2 text-sm font-medium leading-tight group-hover:text-primary">
                    {product.name}
                  </p>
                  {product.brand && (
                    <p className="text-xs text-muted-foreground">{product.brand}</p>
                  )}
                  <div className="mt-auto flex items-baseline gap-1.5 pt-1">
                    {product.cheapestPrice != null ? (
                      <span className="text-sm font-semibold text-primary">
                        {formatPrice(product.cheapestPrice)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">No price</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {product.cheapestRetailer && (
                      <span className="text-[10px] text-muted-foreground">
                        at {product.cheapestRetailer}
                      </span>
                    )}
                    {product.isAidEligible && (
                      <Badge variant="secondary" className="h-4 text-[10px]">
                        SARA
                      </Badge>
                    )}
                  </div>
                </div>
              </Link>
            ))}
      </div>

      {!isLoading && products.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No deals available right now.</p>
        </div>
      )}
    </div>
  );
}
