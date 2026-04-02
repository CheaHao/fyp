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

const SIDEBAR_VISIBLE_COUNT = 5;

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-emerald-100 pb-4">
      <h3 className="mb-2.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-emerald-900">
        {title}
      </h3>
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
    <label className="flex cursor-pointer items-center gap-2 py-1 text-[13px] text-slate-600 hover:text-slate-900">
      <span
        className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
          checked ? 'border-emerald-500 bg-emerald-500' : 'border-emerald-200 bg-white'
        }`}
      >
        {checked && <span className="size-1.5 rounded-full bg-white" />}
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
    <label className="flex cursor-pointer items-center gap-2 py-1 text-[13px] text-slate-600 hover:text-slate-900">
      <span
        className={`flex size-4 shrink-0 items-center justify-center rounded-[4px] border ${
          checked
            ? 'border-emerald-500 bg-emerald-500 text-white'
            : 'border-emerald-200 bg-white text-transparent'
        }`}
      >
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
          <path
            d="M1 4L3.5 6.5L9 1"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

function ExpandableList({ items }: { items: { key: string; node: React.ReactNode }[] }) {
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
          className="mt-1 text-[12px] font-semibold text-emerald-600 hover:text-emerald-700"
        >
          {expanded ? 'View Less' : 'View More'}
        </button>
      )}
    </>
  );
}

function BrowseContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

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

  function handlePriceFilter() {
    updateParams({
      minPrice: minPriceInput.trim() || undefined,
      maxPrice: maxPriceInput.trim() || undefined,
    });
  }

  function clearFilters() {
    router.push('/browse');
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
        { value: 'name_asc', label: 'Name: A-Z' },
        { value: 'name_desc', label: 'Name: Z-A' },
      ].find((option) => option.value === sort)?.label
    : undefined;

  const sortOptions = [
    { value: '', label: 'Relevance' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'name_asc', label: 'Name: A-Z' },
    { value: 'name_desc', label: 'Name: Z-A' },
  ];

  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (q) {
    activeChips.push({
      key: 'q',
      label: q,
      onClear: () => {
        updateParam('q', undefined);
      },
    });
  }
  if (activeCategoryName) {
    activeChips.push({
      key: 'cat',
      label: activeCategoryName,
      onClear: () => updateParam('categoryId', undefined),
    });
  }
  if (activeSupermarketName) {
    activeChips.push({
      key: 'sm',
      label: activeSupermarketName,
      onClear: () => updateParam('supermarketId', undefined),
    });
  }
  if (minPrice != null || maxPrice != null) {
    activeChips.push({
      key: 'price',
      label: `RM ${minPrice ?? 0} - RM ${maxPrice ?? 'max'}`,
      onClear: () => {
        updateParams({ minPrice: undefined, maxPrice: undefined });
        setMinPriceInput('');
        setMaxPriceInput('');
      },
    });
  }
  if (activeSortLabel) {
    activeChips.push({
      key: 'sort',
      label: activeSortLabel,
      onClear: () => updateParam('sort', undefined),
    });
  }

  const sidebarContent = (
    <div className="flex flex-col gap-4">
      <h2 className="text-[15px] font-bold text-emerald-950">Filters</h2>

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

      <FilterSection title="Price Range">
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
              className="h-8 w-full rounded-lg border border-emerald-200 bg-white pl-8 pr-2 text-[12px] text-slate-700 outline-none focus:border-emerald-400"
            />
          </div>
          <span className="text-[11px] text-slate-400">-</span>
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
              className="h-8 w-full rounded-lg border border-emerald-200 bg-white pl-8 pr-2 text-[12px] text-slate-700 outline-none focus:border-emerald-400"
            />
          </div>
        </div>
      </FilterSection>

      <FilterSection title="Store">
        <ExpandableList
          items={supermarkets
            .filter(
              (store) =>
                store.isActive &&
                !store.name.toLowerCase().includes('dosm') &&
                !store.name.toLowerCase().includes('opendosm'),
            )
            .map((store) => ({
              key: store.supermarketId,
              node: (
                <FilterRadio
                  label={store.name}
                  checked={store.supermarketId === supermarketId}
                  onChange={() =>
                    updateParam(
                      'supermarketId',
                      store.supermarketId === supermarketId ? undefined : store.supermarketId,
                    )
                  }
                />
              ),
            }))}
        />
      </FilterSection>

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
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 sm:pb-12 sm:pt-6 lg:px-8">
        <section className="mb-4 sm:mb-5">
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-emerald-700">
            Smart Price Comparison
          </p>
          <h1 className="mt-1 font-display text-[2rem] font-bold leading-tight tracking-tight text-emerald-950 sm:text-[2.3rem]">
            Browse Products
          </h1>
          {isLoading ? (
            <div className="mt-2">
              <Skeleton className="h-4 w-40 rounded" />
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Showing <span className="font-semibold text-slate-800">{products.length}</span> of{' '}
              <span className="font-semibold text-slate-800">{total.toLocaleString()}</span>{' '}
              products
              {(q || activeCategoryName) && (
                <>
                  {' '}
                  for{' '}
                  <span className="font-semibold text-emerald-900">
                    &ldquo;{q || activeCategoryName}&rdquo;
                  </span>
                </>
              )}
            </p>
          )}
        </section>

        <div className="mx-auto flex max-w-7xl gap-0 lg:gap-6">
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-20 rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-[0_12px_28px_rgba(5,33,35,0.08)]">
              {sidebarContent}
            </div>
          </aside>

          {mobileSidebarOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="absolute inset-0 bg-emerald-950/45 backdrop-blur-[2px]"
                onClick={() => setMobileSidebarOpen(false)}
              />
              <div className="relative z-10 h-full w-72 overflow-y-auto bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-emerald-950">Filters</h2>
                  <button onClick={() => setMobileSidebarOpen(false)} aria-label="Close filters">
                    <X className="size-5 text-slate-500" />
                  </button>
                </div>
                {sidebarContent}
              </div>
            </div>
          )}

          <main className="min-w-0 flex-1">
            <div className="p-0.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMobileSidebarOpen(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 lg:hidden"
                  >
                    <SlidersHorizontal className="size-3.5" />
                    Filters
                  </button>
                  <p className="text-[12px] font-medium text-slate-500">
                    Fine-tune by category, store, or budget.
                  </p>
                </div>

                <div className="relative shrink-0">
                  <select
                    value={sort ?? ''}
                    onChange={(e) => updateParam('sort', e.target.value || undefined)}
                    className="h-9 appearance-none rounded-lg border border-emerald-200 bg-white py-0 pl-3 pr-8 text-[13px] font-semibold text-slate-700 outline-none focus:border-emerald-400"
                  >
                    {sortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {activeChips.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {activeChips.map((chip) => (
                    <span
                      key={chip.key}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[12px] font-medium text-emerald-900"
                    >
                      {chip.label}
                      <button
                        onClick={chip.onClear}
                        className="ml-0.5 rounded-full p-px hover:bg-emerald-100"
                        aria-label={`Clear ${chip.label} filter`}
                      >
                        <X className="size-3 text-emerald-700" />
                      </button>
                    </span>
                  ))}
                  <button
                    onClick={clearFilters}
                    className="text-[12px] font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {isLoading
                ? Array.from({ length: 12 }).map((_, index) => (
                    <div
                      key={index}
                      className="overflow-hidden rounded-[14px] border border-slate-200/90 bg-white p-3.5"
                    >
                      <Skeleton className="h-28 w-full rounded-lg" />
                      <div className="mt-3 space-y-2">
                        <Skeleton className="h-4 w-4/5 rounded" />
                        <Skeleton className="h-3 w-2/3 rounded" />
                        <Skeleton className="h-6 w-2/3 rounded" />
                        <Skeleton className="h-9 w-full rounded-xl" />
                      </div>
                    </div>
                  ))
                : products.map((product, index) => {
                    const subtitle =
                      product.cheapestRetailer ?? product.categoryName ?? 'Local shop';
                    const displayPrice =
                      product.cheapestPrice != null
                        ? formatPrice(product.cheapestPrice).replace('RM ', 'RM')
                        : null;

                    return (
                      <Link
                        key={`${product.productId}-${index}`}
                        href={`/products/${product.productId}`}
                        className="group flex h-full min-h-[320px] flex-col overflow-hidden rounded-[14px] border border-slate-200/90 bg-white p-3.5 shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_10px_22px_rgba(5,33,35,0.12)]"
                      >
                        <div className="relative flex h-30 items-center justify-center">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              loading="lazy"
                              className="h-full max-h-[120px] w-full max-w-[130px] object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                                const fallback = e.currentTarget
                                  .nextElementSibling as HTMLElement | null;
                                if (fallback) fallback.style.display = 'flex';
                              }}
                            />
                          ) : null}
                          <span
                            className="hidden select-none text-[52px] font-bold leading-none text-emerald-900/35"
                            style={{ display: product.imageUrl ? 'none' : 'flex' }}
                          >
                            {product.name.charAt(0).toUpperCase()}
                          </span>
                        </div>

                        <div className="mt-6 flex flex-1 flex-col">
                          <p className="line-clamp-2 text-center text-[15px] font-bold leading-snug text-slate-950">
                            {product.name}
                          </p>
                          <p className="mt-2 line-clamp-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-500">
                            ({subtitle})
                          </p>

                          {product.isAidEligible && (
                            <div className="mt-2 flex justify-center">
                              <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                                SARA
                              </span>
                            </div>
                          )}

                          <div className="mt-auto pt-4">
                            <div className="text-center text-emerald-700">
                              {displayPrice ? (
                                <span className="text-[1.8rem] font-extrabold leading-none">
                                  {displayPrice}
                                </span>
                              ) : (
                                <span className="text-sm font-semibold text-slate-400">
                                  No price
                                </span>
                              )}
                            </div>
                            <div className="mt-3 flex h-9 items-center justify-center rounded-xl bg-[#eef1e8] text-[13px] font-semibold text-emerald-900 transition-colors group-hover:bg-lime-300 group-hover:text-emerald-950">
                              View Item
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
            </div>

            {!isLoading && products.length === 0 && (
              <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-white/90 px-4 py-16 text-center">
                <p className="text-sm text-slate-500">No products found.</p>
                {hasActiveFilters && (
                  <button
                    onClick={clearFilters}
                    className="mt-2 text-[13px] font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}

            {hasNextPage && (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="gap-1 rounded-lg border-emerald-200 bg-white text-[13px] font-semibold text-slate-700 hover:bg-emerald-50"
                >
                  {isFetchingNextPage ? 'Loading...' : 'Load more'}
                  <ChevronDown className="size-3.5" />
                </Button>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
          <div className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
            <div className="rounded-[28px] border border-emerald-200/70 bg-white/95 p-4 shadow-[0_14px_38px_rgba(5,33,35,0.12)] sm:p-6">
              <Skeleton className="h-6 w-40 rounded" />
              <Skeleton className="mt-3 h-10 w-full max-w-xl rounded-xl" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-[14px] border border-slate-200/90 bg-white p-3.5"
                >
                  <Skeleton className="h-28 w-full rounded-lg" />
                  <div className="mt-3 space-y-2">
                    <Skeleton className="h-4 w-4/5 rounded" />
                    <Skeleton className="h-3 w-2/3 rounded" />
                    <Skeleton className="h-6 w-2/3 rounded" />
                    <Skeleton className="h-9 w-full rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
