'use client';

import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useMemo, useCallback, Suspense } from 'react';
import { X, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchProducts } from '@/hooks/use-search';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { formatPrice } from '@/lib/utils';

/* ── tiny helpers ─────────────────────────────────── */
const SIDEBAR_VISIBLE_COUNT = 5; // show 5 items then "View More"

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 pb-4">
      <h3 className="mb-2.5 text-[13px] font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}

function FilterRadio({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-0.75 text-[13px] text-slate-600 hover:text-slate-900">
      <span
        className={`flex size-3.75 shrink-0 items-center justify-center rounded-full border ${
          checked ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'
        }`}
      >
        {checked && <span className="size-1.25 rounded-full bg-white" />}
      </span>
      <input type="radio" className="sr-only" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

function FilterCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-0.75 text-[13px] text-slate-600 hover:text-slate-900">
      <span
        className={`flex size-3.75 shrink-0 items-center justify-center rounded-[3px] border ${
          checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white'
        }`}
      >
        {checked && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path
              d="M1 4L3.5 6.5L9 1"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

function ExpandableList({
  items,
  renderItem,
}: {
  items: { key: string; node: React.ReactNode }[];
  renderItem?: undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, SIDEBAR_VISIBLE_COUNT);
  const hasMore = items.length > SIDEBAR_VISIBLE_COUNT;
  return (
    <>
      {visible.map((item) => (
        <div key={item.key}>{item.node}</div>
      ))}
      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-[12px] font-medium text-emerald-600 hover:text-emerald-700"
        >
          {expanded ? 'View Less' : 'View More'}
        </button>
      )}
    </>
  );
}

/* ── main browse content ──────────────────────────── */
function BrowseContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  const [minPriceInput, setMinPriceInput] = useState(searchParams.get('minPrice') ?? '');
  const [maxPriceInput, setMaxPriceInput] = useState(searchParams.get('maxPrice') ?? '');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const categoryId = searchParams.get('categoryId') ?? undefined;
  const supermarketId = searchParams.get('supermarketId') ?? undefined;
  const aidProgramId = searchParams.get('aidProgramId') ?? undefined;
  const sort = searchParams.get('sort') ?? undefined;
  const q = searchParams.get('q') ?? undefined;
  const minPrice = searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined;
  const maxPrice = searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined;

  const { data: categoriesData } = useCategories({ page: 1, limit: 50 });
  const { data: supermarketsData } = useSupermarkets({ page: 1, limit: 50 });

  const categories = categoriesData?.data ?? [];
  const supermarkets = supermarketsData?.data ?? [];
  const topCategories = categories.filter((c) => !c.parentName);

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useSearchProducts({
    q,
    categoryId,
    supermarketId,
    aidProgramId,
    minPrice,
    maxPrice,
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

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      router.push(`/browse?${params.toString()}`);
    },
    [searchParams, router],
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    updateParam('q', searchInput.trim() || undefined);
  }

  function handlePriceFilter() {
    updateParams({
      minPrice: minPriceInput.trim() || undefined,
      maxPrice: maxPriceInput.trim() || undefined,
    });
  }

  function clearFilters() {
    router.push('/browse');
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
  }

  const hasActiveFilters = !!(
    q ||
    categoryId ||
    supermarketId ||
    aidProgramId ||
    sort ||
    minPrice ||
    maxPrice
  );
  const activeCategoryName = categories.find((c) => c.categoryId === categoryId)?.categoryName;
  const activeSupermarketName = supermarkets.find((s) => s.supermarketId === supermarketId)?.name;
  const activeSortLabel = sort
    ? [
        { value: 'price_asc', label: 'Price: Low to High' },
        { value: 'price_desc', label: 'Price: High to Low' },
        { value: 'name_asc', label: 'Name: A–Z' },
        { value: 'name_desc', label: 'Name: Z–A' },
      ].find((o) => o.value === sort)?.label
    : undefined;

  const sortOptions = [
    { value: '', label: 'Relevance' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'name_asc', label: 'Name: A–Z' },
    { value: 'name_desc', label: 'Name: Z–A' },
  ];

  /* chip data */
  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (q)
    activeChips.push({
      key: 'q',
      label: q,
      onClear: () => {
        updateParam('q', undefined);
        setSearchInput('');
      },
    });
  if (activeCategoryName)
    activeChips.push({
      key: 'cat',
      label: activeCategoryName,
      onClear: () => updateParam('categoryId', undefined),
    });
  if (activeSupermarketName)
    activeChips.push({
      key: 'sm',
      label: activeSupermarketName,
      onClear: () => updateParam('supermarketId', undefined),
    });
  if (minPrice != null || maxPrice != null) {
    const label = `RM ${minPrice ?? 0} – RM ${maxPrice ?? '∞'}`;
    activeChips.push({
      key: 'price',
      label,
      onClear: () => {
        updateParams({ minPrice: undefined, maxPrice: undefined });
        setMinPriceInput('');
        setMaxPriceInput('');
      },
    });
  }
  if (activeSortLabel)
    activeChips.push({
      key: 'sort',
      label: activeSortLabel,
      onClear: () => updateParam('sort', undefined),
    });

  /* ── Sidebar content (shared between desktop & mobile) ── */
  const sidebarContent = (
    <div className="flex flex-col gap-4">
      <h2 className="text-[15px] font-bold text-slate-900">Filter</h2>

      {/* Categories */}
      <FilterSection title="Categories">
        <ExpandableList
          items={topCategories.map((cat) => ({
            key: cat.categoryId,
            node: (
              <FilterRadio
                label={cat.categoryName}
                checked={cat.categoryId === categoryId}
                onChange={() =>
                  updateParam(
                    'categoryId',
                    cat.categoryId === categoryId ? undefined : cat.categoryId,
                  )
                }
              />
            ),
          }))}
        />
      </FilterSection>

      {/* Price */}
      <FilterSection title="Price">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
              RM
            </span>
            <input
              type="number"
              placeholder="Min"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              onBlur={handlePriceFilter}
              onKeyDown={(e) => e.key === 'Enter' && handlePriceFilter()}
              className="h-8 w-full rounded border border-slate-200 bg-white pl-8 pr-2 text-[12px] text-slate-700 outline-none focus:border-emerald-400"
            />
          </div>
          <span className="text-[11px] text-slate-400">–</span>
          <div className="relative flex-1">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
              RM
            </span>
            <input
              type="number"
              placeholder="Max"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              onBlur={handlePriceFilter}
              onKeyDown={(e) => e.key === 'Enter' && handlePriceFilter()}
              className="h-8 w-full rounded border border-slate-200 bg-white pl-8 pr-2 text-[12px] text-slate-700 outline-none focus:border-emerald-400"
            />
          </div>
        </div>
      </FilterSection>

      {/* Store */}
      <FilterSection title="Store">
        <ExpandableList
          items={supermarkets
            .filter(
              (s) =>
                s.isActive &&
                !s.name.toLowerCase().includes('dosm') &&
                !s.name.toLowerCase().includes('opendosm'),
            )
            .map((s) => ({
              key: s.supermarketId,
              node: (
                <FilterRadio
                  label={s.name}
                  checked={s.supermarketId === supermarketId}
                  onChange={() =>
                    updateParam(
                      'supermarketId',
                      s.supermarketId === supermarketId ? undefined : s.supermarketId,
                    )
                  }
                />
              ),
            }))}
        />
      </FilterSection>

      {/* Eligibility */}
      <FilterSection title="Eligibility">
        <FilterCheckbox
          label="SARA eligible"
          checked={aidProgramId === 'sara'}
          onChange={() => updateParam('aidProgramId', aidProgramId === 'sara' ? undefined : 'sara')}
        />
      </FilterSection>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/60">
      <div className="mx-auto flex max-w-7xl gap-0 px-4 py-5 sm:px-6 lg:gap-6 lg:px-8">
        {/* ── Desktop sidebar ── */}
        <aside className="hidden w-55 shrink-0 lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2">
            {sidebarContent}
          </div>
        </aside>

        {/* ── Mobile sidebar overlay ── */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="absolute inset-0 bg-black/30"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative z-10 h-full w-70 overflow-y-auto bg-white p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-slate-900">Filters</h2>
                <button onClick={() => setMobileSidebarOpen(false)}>
                  <X className="size-5 text-slate-500" />
                </button>
              </div>
              {sidebarContent}
            </div>
          </div>
        )}

        {/* ── Main content area ── */}
        <main className="min-w-0 flex-1">
          {/* Results header row */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* Mobile filter toggle */}
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 lg:hidden"
              >
                <SlidersHorizontal className="size-3.5" />
                Filters
              </button>
              <div className="text-[13px] text-slate-500">
                {isLoading ? (
                  <Skeleton className="inline-block h-4 w-32" />
                ) : (
                  <p>
                    Showing{' '}
                    <span className="font-medium text-slate-700">1 – {products.length}</span> out of{' '}
                    <span className="font-medium text-slate-700">{total.toLocaleString()}</span>
                    {(q || activeCategoryName) && (
                      <>
                        {' '}
                        for{' '}
                        <span className="font-semibold text-slate-900">
                          &ldquo;{q || activeCategoryName}&rdquo;
                        </span>
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* Sort dropdown */}
            <div className="relative shrink-0">
              <select
                value={sort ?? ''}
                onChange={(e) => updateParam('sort', e.target.value || undefined)}
                className="h-8 appearance-none rounded-lg border border-slate-200 bg-white py-0 pl-3 pr-8 text-[13px] font-medium text-slate-700 outline-none focus:border-emerald-400"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.75 text-[12px] font-medium text-slate-600"
                >
                  {chip.label}
                  <button
                    onClick={chip.onClear}
                    className="ml-0.5 rounded-full p-px hover:bg-slate-100"
                  >
                    <X className="size-3 text-slate-400" />
                  </button>
                </span>
              ))}
              <button
                onClick={clearFilters}
                className="text-[12px] font-medium text-emerald-600 hover:text-emerald-700"
              >
                Clear Filter
              </button>
            </div>
          )}

          {/* Product grid */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {isLoading
              ? Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-lg border border-slate-300 bg-white"
                  >
                    <Skeleton className="aspect-square w-full" />
                    <div className="space-y-2 p-3">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-5 w-1/3" />
                    </div>
                  </div>
                ))
              : products.map((product, index) => (
                  <Link
                    key={`${product.productId}-${index}`}
                    href={`/products/${product.productId}`}
                    className="group flex flex-col overflow-hidden rounded-lg border border-slate-300 bg-white transition-shadow hover:shadow-md"
                  >
                    {/* Product image / placeholder */}
                    <div className="flex aspect-square items-center justify-center bg-slate-50">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          loading="lazy"
                          className="size-full object-contain p-4"
                        />
                      ) : (
                        <span className="select-none text-5xl font-extralight text-slate-200">
                          {product.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Card body */}
                    <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5">
                      <p className="line-clamp-2 text-[13px] font-semibold leading-snug tracking-tight text-slate-500 group-hover:text-emerald-600">
                        {product.name}
                      </p>

                      {/* Price + Supermarket */}
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        {product.cheapestPrice != null ? (
                          <span className="text-base font-bold text-slate-900">
                            {formatPrice(product.cheapestPrice)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">No price</span>
                        )}
                        {product.cheapestRetailer && (
                          <span className="text-[11px] text-slate-500">
                            {product.cheapestRetailer}
                          </span>
                        )}
                      </div>

                      {/* SARA */}
                      {product.isAidEligible && (
                        <div className="mt-1.5">
                          <span className="rounded bg-emerald-500/10 px-1.5 py-px text-[10px] font-semibold text-emerald-700">
                            SARA
                          </span>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
          </div>

          {/* Empty state */}
          {!isLoading && products.length === 0 && (
            <div className="py-20 text-center">
              <p className="text-sm text-slate-500">No products found.</p>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-[13px] font-medium text-emerald-600 hover:text-emerald-700"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {/* Load more */}
          {hasNextPage && (
            <div className="mt-6 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="gap-1 rounded-lg border-slate-200 text-[13px] font-medium text-slate-600"
              >
                {isFetchingNextPage ? 'Loading...' : 'Load more'}
                <ChevronDown className="size-3.5" />
              </Button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/60">
          <div className="mx-auto flex max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:px-8">
            <aside className="hidden w-55 shrink-0 lg:block">
              <Skeleton className="h-6 w-16" />
              <div className="mt-4 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-4 w-full" />
                ))}
              </div>
            </aside>
            <main className="flex-1">
              <Skeleton className="h-5 w-60" />
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <Skeleton className="aspect-square w-full" />
                    <div className="space-y-2 p-3">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-5 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            </main>
          </div>
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
