'use client';

import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useMemo, useCallback, useEffect, Suspense } from 'react';
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { formatPrice } from '@/lib/utils';

function BrowseContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const categoryId = searchParams.get('categoryId') ?? undefined;
  const supermarketId = searchParams.get('supermarketId') ?? undefined;
  const sort = searchParams.get('sort') ?? undefined;
  const q = searchParams.get('q') ?? undefined;

  const { data: categoriesData } = useCategories({ page: 1, limit: 50 });
  const { data: supermarketsData } = useSupermarkets({ page: 1, limit: 50 });

  const categories = categoriesData?.data ?? [];
  const supermarkets = supermarketsData?.data ?? [];
  const topCategories = categories.filter((c) => !c.parentName);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSearchProducts({
    q,
    categoryId,
    supermarketId,
    sort,
    limit: 24,
  });

  const products = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);
  const total = data?.pages[0]?.total ?? 0;

  const updateParam = useCallback(
    (key: string, value: string | undefined) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      router.push(`/browse?${params.toString()}`);
    },
    [searchParams, router],
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    updateParam('q', searchInput.trim() || undefined);
  }

  function clearFilters() {
    router.push('/browse');
    setSearchInput('');
  }

  const hasActiveFilters = !!(q || categoryId || supermarketId || sort);
  const activeCategoryName = categories.find((c) => c.categoryId === categoryId)?.categoryName;
  const activeSupermarketName = supermarkets.find((s) => s.supermarketId === supermarketId)?.name;

  const sortOptions = [
    { value: '', label: 'Relevance' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'name_asc', label: 'Name: A–Z' },
    { value: 'name_desc', label: 'Name: Z–A' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Search header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
            {q ? `Results for "${q}"` : 'Browse Products'}
          </h1>
          {!isLoading && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {total.toLocaleString()} product{total !== 1 ? 's' : ''} found
            </p>
          )}
        </div>
        <form onSubmit={handleSearch} className="flex gap-2 sm:w-auto sm:min-w-[320px]">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </div>
          <Button type="submit" size="lg">
            Search
          </Button>
        </form>
      </div>

      {/* Filter bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFiltersOpen(!filtersOpen)}
          className="gap-1.5"
        >
          <SlidersHorizontal className="size-3.5" />
          Filters
          {hasActiveFilters && (
            <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {[categoryId, supermarketId, sort].filter(Boolean).length}
            </span>
          )}
        </Button>

        {/* Sort dropdown */}
        <select
          value={sort ?? ''}
          onChange={(e) => updateParam('sort', e.target.value || undefined)}
          className="h-7 rounded-lg border border-input bg-background px-2 text-sm outline-none focus:border-ring"
        >
          {sortOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Active filter tags */}
        {activeCategoryName && (
          <Badge variant="secondary" className="gap-1">
            {activeCategoryName}
            <button onClick={() => updateParam('categoryId', undefined)}>
              <X className="size-3" />
            </button>
          </Badge>
        )}
        {activeSupermarketName && (
          <Badge variant="secondary" className="gap-1">
            {activeSupermarketName}
            <button onClick={() => updateParam('supermarketId', undefined)}>
              <X className="size-3" />
            </button>
          </Badge>
        )}
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Expandable filter panel */}
      {filtersOpen && (
        <div className="mt-3 rounded-lg border border-border bg-card p-4">
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Category filter */}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Category</h3>
              <div className="flex flex-wrap gap-1.5">
                {topCategories.map((cat) => (
                  <button
                    key={cat.categoryId}
                    onClick={() =>
                      updateParam(
                        'categoryId',
                        cat.categoryId === categoryId ? undefined : cat.categoryId,
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      cat.categoryId === categoryId
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:border-primary/30 hover:bg-muted'
                    }`}
                  >
                    {cat.categoryName}
                  </button>
                ))}
              </div>
            </div>

            {/* Supermarket filter */}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Supermarket</h3>
              <div className="flex flex-wrap gap-1.5">
                {supermarkets
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <button
                      key={s.supermarketId}
                      onClick={() =>
                        updateParam(
                          'supermarketId',
                          s.supermarketId === supermarketId ? undefined : s.supermarketId,
                        )
                      }
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        s.supermarketId === supermarketId
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:border-primary/30 hover:bg-muted'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product grid */}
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
                    {product.lowestPrice != null ? (
                      <span className="text-sm font-semibold text-primary">
                        {formatPrice(product.lowestPrice)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">No price</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {product.supermarketName && (
                      <span className="text-[10px] text-muted-foreground">
                        at {product.supermarketName}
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

      {/* Empty state */}
      {!isLoading && products.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No products found.</p>
          {hasActiveFilters && (
            <Button variant="link" onClick={clearFilters} className="mt-2">
              Clear filters
            </Button>
          )}
        </div>
      )}

      {/* Load more */}
      {hasNextPage && (
        <div className="mt-8 flex justify-center">
          <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? 'Loading...' : 'Load more'}
            <ChevronDown className="ml-1 size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Skeleton className="h-8 w-48" />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="aspect-square rounded-lg" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
