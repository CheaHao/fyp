'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';

import { ConsumerSection } from '@/components/consumer/page-header';
import { ProductCard } from '@/components/consumer/product-card';
import { SearchFilters } from '@/components/consumer/search-filters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';
import { useSearchProducts } from '@/hooks/use-search';
import { formatNumber } from '@/lib/utils';
import type { SearchProductsParams } from '@/types';

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<SearchProductsParams>(() => ({
    q: searchParams.get('q') ?? undefined,
    categoryId: searchParams.get('categoryId') ?? undefined,
    supermarketId: searchParams.get('supermarketId') ?? undefined,
    aidProgramId: searchParams.get('aidProgramId') ?? undefined,
    minPrice: searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined,
    maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined,
    sort: searchParams.get('sort') ?? undefined,
  }));

  const [searchInput, setSearchInput] = useState(filters.q ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data: categoriesData } = useCategories({ limit: 8 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) => ({ ...previous, q: searchInput || undefined }));
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.categoryId) params.set('categoryId', filters.categoryId);
    if (filters.supermarketId) params.set('supermarketId', filters.supermarketId);
    if (filters.aidProgramId) params.set('aidProgramId', filters.aidProgramId);
    if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
    if (filters.sort) params.set('sort', filters.sort);

    const queryString = params.toString();
    router.replace(`/search${queryString ? `?${queryString}` : ''}`, { scroll: false });
  }, [filters, router]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSearchProducts(filters);

  const products = data?.pages.flatMap((page) => page.data) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const activeFilterCount = [
    filters.categoryId,
    filters.supermarketId,
    filters.aidProgramId,
    filters.minPrice !== undefined ? 'min' : undefined,
    filters.maxPrice !== undefined ? 'max' : undefined,
    filters.sort,
  ].filter(Boolean).length;

  const handleFilterChange = useCallback((patch: Partial<SearchProductsParams>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
  }, []);

  const handleReset = useCallback(() => {
    setFilters({ q: filters.q });
  }, [filters.q]);

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Search products</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Compare prices with the same green-and-neutral hierarchy used in the mobile app.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search rice, milk, eggs, detergent..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="h-12 rounded-xl border-border bg-card pl-11 text-base shadow-none"
            />
          </div>

          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger asChild>
              <Button variant={activeFilterCount > 0 ? 'default' : 'outline'} size="lg">
                <SlidersHorizontal className="size-4" />
                Filters
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[21rem] border-border bg-background">
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
              </SheetHeader>
              <div className="mt-4">
                <SearchFilters
                  filters={filters}
                  onChange={handleFilterChange}
                  onReset={handleReset}
                />
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {activeFilterCount > 0
              ? `${activeFilterCount} active filter${activeFilterCount > 1 ? 's' : ''}`
              : 'No filters applied'}
          </p>
          {activeFilterCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={handleReset}>
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {(categoriesData?.data ?? []).map((category) => (
            <button
              key={category.categoryId}
              type="button"
              onClick={() => handleFilterChange({ categoryId: category.categoryId })}
            >
              <Badge
                variant="outline"
                className="rounded-full border-border bg-card px-4 py-2 text-sm hover:border-primary/30 hover:bg-primary/5"
              >
                {category.categoryName}
              </Badge>
            </button>
          ))}
        </div>
      </section>

      <ConsumerSection
        title="Results"
        description={
          isLoading
            ? 'Loading the latest matches.'
            : `${formatNumber(total)} ${total === 1 ? 'product' : 'products'} found`
        }
      >
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted">
              <Search className="size-6 text-muted-foreground" />
            </div>
            <p className="mt-4 text-lg font-semibold">
              {filters.q ? 'No products found' : 'Start with a product name'}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {filters.q
                ? `Try adjusting your search for "${filters.q}" or relaxing the current filters.`
                : 'Search by product, brand, or category to see cross-store results here.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.productId} product={product} />
              ))}
            </div>

            {hasNextPage ? (
              <div className="flex justify-center pt-6">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    'Load more products'
                  )}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </ConsumerSection>
    </div>
  );
}
