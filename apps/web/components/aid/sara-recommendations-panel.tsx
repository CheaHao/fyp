'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Lightbulb,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  ShoppingBag,
  Store,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAidEligibleSupermarkets, useSaraRecommendations } from '@/hooks/use-aid';
import { useCategories } from '@/hooks/use-categories';
import { useAddCartItem, useEnsureCart } from '@/hooks/use-carts';
import { usePreferences } from '@/hooks/use-preferences';
import { useSupermarkets } from '@/hooks/use-retailers';
import { formatPrice, resolveImageUri } from '@/lib/utils';
import type {
  Category,
  DietaryTag,
  RecommendationPriority,
  SaraBasketFilters,
  SaraBasketProduct,
  SaraBasketResponse,
} from '@/types';

const BUDGET_PRESETS = [20, 50, 100, 150, 200] as const;

const DIETARY_OPTIONS: Array<{ value: DietaryTag; label: string }> = [
  { value: 'halal', label: 'Halal' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'no_pork', label: 'No pork' },
  { value: 'no_beef', label: 'No beef' },
];

const PRIORITY_OPTIONS: Array<{
  value: RecommendationPriority;
  label: string;
  description: string;
}> = [
  { value: 'cheapest', label: 'Cheapest', description: 'Lowest prices.' },
  {
    value: 'best_value',
    label: 'Best value',
    description: 'Best overall value.',
  },
  {
    value: 'my_habits',
    label: 'My habits',
    description: 'Based on your habits.',
  },
];

function toProductName(product: SaraBasketProduct): string {
  return product.name || product.productName || 'Unknown product';
}

function TrendBadge({
  trend,
}: {
  trend: { direction: 'up' | 'down' | 'stable'; pctChange: number } | null;
}) {
  if (!trend || trend.direction === 'stable') return null;
  const isDown = trend.direction === 'down';
  const Icon = isDown ? TrendingDown : TrendingUp;
  const colorClass = isDown
    ? 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-600/20'
    : 'bg-rose-500/10 text-rose-700 ring-1 ring-rose-600/20';
  const sign = isDown ? '' : '+';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${colorClass}`}>
      <Icon className="size-3" />
      {sign}
      {trend.pctChange.toFixed(1)}%
    </span>
  );
}

function ProductRow({ product }: { product: SaraBasketProduct }) {
  const [imageError, setImageError] = useState(false);
  const imageUri = resolveImageUri(product.imageUrl);
  const productName = toProductName(product);

  return (
    <Link
      href={`/products/${product.productId}`}
      className="block rounded-2xl border border-slate-200 bg-white px-4 py-4 transition-colors hover:border-emerald-300"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-[70px] w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
          {imageUri && !imageError ? (
            <img
              src={imageUri}
              alt={productName}
              className="h-[82%] w-[82%] object-contain"
              onError={() => setImageError(true)}
            />
          ) : (
            <span className="text-2xl font-bold text-slate-400">{productName.charAt(0).toUpperCase()}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700">
              SARA
            </span>
            {product.categoryName ? (
              <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {product.categoryName}
              </span>
            ) : null}
            <TrendBadge trend={product.priceTrend} />
          </div>
          <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">{productName}</p>
          {product.brand ? <p className="text-xs text-slate-500">{product.brand}</p> : null}
          <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[1.1rem] font-bold leading-none text-emerald-700">
                {formatPrice(product.price)}
              </p>
              <p className="mt-1 text-xs text-slate-500">at {product.supermarketName}</p>
            </div>
          </div>
        </div>
      </div>

      {product.reasons.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-2.5">
          <ul className="space-y-1.5">
            {product.reasons.slice(0, 2).map((reason) => (
              <li key={reason} className="flex items-start gap-1.5 text-xs text-slate-600">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Link>
  );
}

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

function formatSelectedCategories(selectedIds: string[], categories: Category[]) {
  if (selectedIds.length === 0) return 'All eligible categories';
  const selectedNames = categories
    .filter((item) => selectedIds.includes(item.categoryId))
    .map((item) => item.categoryName);
  if (selectedNames.length <= 2) return selectedNames.join(', ');
  return `${selectedNames.length} categories selected`;
}

interface SaraRecommendationsPanelProps {
  programId: string;
}

export function SaraRecommendationsPanel({ programId }: SaraRecommendationsPanelProps) {
  const [filters, setFilters] = useState<Partial<SaraBasketFilters>>({});
  const [customBudget, setCustomBudget] = useState('');
  const [addingAllToCart, setAddingAllToCart] = useState(false);
  const prefsApplied = useRef(false);

  const { data: preferences } = usePreferences();
  const { data: eligibleData } = useAidEligibleSupermarkets(programId);
  const { data: supermarketsData } = useSupermarkets();
  const { data: categoriesData } = useCategories({ page: 1, limit: 120 });
  const recommendation = useSaraRecommendations(programId);
  const ensureCart = useEnsureCart();
  const addCartItem = useAddCartItem();

  useEffect(() => {
    if (prefsApplied.current || !preferences) return;
    const dietaryPreferences = preferences.dietaryPreferences ?? [];
    if (dietaryPreferences.length > 0) {
      setFilters((current) => ({ ...current, dietaryTags: dietaryPreferences as DietaryTag[] }));
    }
    prefsApplied.current = true;
  }, [preferences]);

  const result = recommendation.data as SaraBasketResponse | undefined;
  const products = useMemo(() => result?.products ?? [], [result?.products]);
  const categories = categoriesData?.data ?? [];

  const supermarkets = useMemo(() => {
    if (result?.supermarkets?.length) {
      return result.supermarkets.map((item) => ({
        supermarketId: item.supermarketId,
        name: item.name,
      }));
    }

    const eligibleIds = new Set(
      (eligibleData ?? []).filter((item) => item.eligible).map((item) => item.supermarketId),
    );
    return (supermarketsData?.data ?? [])
      .filter((item) => eligibleIds.has(item.supermarketId))
      .map((item) => ({ supermarketId: item.supermarketId, name: item.name }));
  }, [result?.supermarkets, eligibleData, supermarketsData?.data]);

  const requiredCount = [
    filters.budget != null && filters.budget > 0,
    typeof filters.supermarketId === 'string' && filters.supermarketId.length > 0,
    typeof filters.priority === 'string' && filters.priority.length > 0,
  ].filter(Boolean).length;
  const allRequiredFilled = requiredCount === 3;

  const selectedDietaryTags = filters.dietaryTags ?? [];
  const selectedCategoryIds = filters.categoryIds ?? [];

  const dietaryLabel =
    selectedDietaryTags.length === 0
      ? 'No dietary restrictions'
      : DIETARY_OPTIONS.filter((option) => selectedDietaryTags.includes(option.value))
          .map((option) => option.label)
          .join(', ');

  const categoryLabel = formatSelectedCategories(selectedCategoryIds, categories);
  const selectedPriority = PRIORITY_OPTIONS.find((option) => option.value === filters.priority);

  const handleBudgetPreset = useCallback((budget: number) => {
    setFilters((current) => ({ ...current, budget }));
    setCustomBudget('');
  }, []);

  const applyCustomBudget = useCallback(() => {
    const parsed = Number.parseFloat(customBudget);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setFilters((current) => ({ ...current, budget: parsed }));
  }, [customBudget]);

  const clearFilters = useCallback(() => {
    setFilters({});
    setCustomBudget('');
  }, []);

  const toggleDietaryTag = useCallback((tag: DietaryTag) => {
    setFilters((current) => {
      const currentTags = current.dietaryTags ?? [];
      const next = currentTags.includes(tag)
        ? currentTags.filter((item) => item !== tag)
        : [...currentTags, tag];
      return { ...current, dietaryTags: next };
    });
  }, []);

  const toggleCategory = useCallback((categoryId: string) => {
    setFilters((current) => {
      const currentIds = current.categoryIds ?? [];
      const next = currentIds.includes(categoryId)
        ? currentIds.filter((item) => item !== categoryId)
        : [...currentIds, categoryId];
      return { ...current, categoryIds: next };
    });
  }, []);

  const runRecommendations = useCallback(() => {
    if (!allRequiredFilled) return;
    recommendation.mutate({
      budget: filters.budget!,
      supermarketId: filters.supermarketId!,
      priority: filters.priority!,
      dietaryTags: filters.dietaryTags ?? [],
      categoryIds: filters.categoryIds ?? [],
    });
  }, [allRequiredFilled, filters, recommendation]);

  const addAllToCart = useCallback(async () => {
    if (products.length === 0) return;
    setAddingAllToCart(true);
    try {
      const cart = await ensureCart.mutateAsync();
      for (const product of products) {
        await addCartItem.mutateAsync({
          cartId: cart.cartId,
          productId: product.productId,
          quantity: 1,
        });
      }
      toast.success(`${products.length} items added to your cart`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not add basket items');
    } finally {
      setAddingAllToCart(false);
    }
  }, [addCartItem, ensureCart, products]);

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7">
      <div className="rounded-2xl border border-emerald-200 bg-[linear-gradient(110deg,rgba(16,185,129,0.12),rgba(236,253,245,0.9))] px-4 py-5 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-800">
              <ShoppingBag className="size-3.5" />
              Smart basket
            </div>
            <h2 className="mt-2.5 font-display text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-950">
              Get recommendations
            </h2>
            <p className="mt-1.5 text-sm text-slate-700">Complete Step 1, then run.</p>
          </div>
          <div className="min-w-[220px] rounded-xl bg-white/85 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Progress</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{requiredCount}/3 ready</p>
            <div className="mt-2.5 flex gap-1.5">
              {[0, 1, 2].map((step) => (
                <span
                  key={step}
                  className={classNames(
                    'h-1.5 flex-1 rounded-full transition-colors',
                    step < requiredCount ? 'bg-emerald-600' : 'bg-slate-300',
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <SlidersHorizontal className="size-3.5 text-emerald-700" />
                    Required
                  </p>
                  <p className="text-xs text-slate-500">Start here</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-600">{requiredCount}/3</span>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-3">
              <div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
                  <Wallet className="size-3.5 text-slate-500" />
                  Budget
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {BUDGET_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleBudgetPreset(preset)}
                      className={classNames(
                        'rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors',
                        filters.budget === preset
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                      )}
                    >
                      RM{preset}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    value={customBudget}
                    onChange={(event) => setCustomBudget(event.target.value)}
                    placeholder="Custom amount"
                    inputMode="decimal"
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none ring-emerald-300 transition focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={applyCustomBudget}
                    className="rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Apply
                  </button>
                </div>
              </div>

              <div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
                  <Store className="size-3.5 text-slate-500" />
                  Supermarket
                </label>
                <select
                  value={filters.supermarketId ?? ''}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, supermarketId: event.target.value }))
                  }
                  className="mt-2.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none ring-emerald-300 transition focus:ring-2"
                >
                  <option value="" disabled>
                    Select a supermarket
                  </option>
                  <option value="all">All supermarkets</option>
                  {supermarkets.map((item) => (
                    <option key={item.supermarketId} value={item.supermarketId}>
                      {item.name}
                    </option>
                  ))}
                </select>
                {supermarkets.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">No eligible supermarkets found yet.</p>
                ) : null}
              </div>

              <div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
                  <Sparkles className="size-3.5 text-slate-500" />
                  Priority
                </label>
                <select
                  value={filters.priority ?? ''}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      priority: event.target.value as RecommendationPriority,
                    }))
                  }
                  className="mt-2.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none ring-emerald-300 transition focus:ring-2"
                >
                  <option value="" disabled>
                    Select a recommendation mode
                  </option>
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500">{selectedPriority?.description ?? 'Pick one.'}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
                2
              </span>
              <div>
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <UtensilsCrossed className="size-3.5 text-slate-600" />
                  Optional
                </p>
                <p className="text-xs text-slate-500">Skip if not needed</p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Dietary</p>
                <p className="mt-1 text-sm text-slate-600">{dietaryLabel}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map((option) => {
                    const active = selectedDietaryTags.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => toggleDietaryTag(option.value)}
                        className={classNames(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100',
                        )}
                      >
                        {active ? <Check className="size-3" /> : null}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">Categories</p>
                <p className="mt-1 text-sm text-slate-600">{categoryLabel}</p>
                <div className="mt-2.5 flex max-h-36 flex-wrap gap-2 overflow-auto pr-1">
                  {categories.map((category) => {
                    const active = selectedCategoryIds.includes(category.categoryId);
                    return (
                      <button
                        key={category.categoryId}
                        type="button"
                        onClick={() => toggleCategory(category.categoryId)}
                        className={classNames(
                          'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100',
                        )}
                      >
                        {category.categoryName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Sparkles className="size-3.5 text-emerald-700" />
                    Run
                  </p>
                  <p className="text-xs text-slate-600">Get your basket</p>
                </div>
              </div>
              <button
                type="button"
                onClick={runRecommendations}
                disabled={!allRequiredFilled || recommendation.isPending}
                className="inline-flex h-11 min-w-[220px] items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
              >
                {recommendation.isPending ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Finding...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    Get recommendations
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Clear all
              </button>
              {!allRequiredFilled ? (
                <p className="text-xs font-medium text-slate-600">Complete Step 1.</p>
              ) : (
                <p className="text-xs font-medium text-emerald-700">Ready.</p>
              )}
            </div>
          </div>

          {recommendation.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {recommendation.error instanceof Error
                ? recommendation.error.message
                : 'Unable to fetch recommendations. Please try again.'}
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <div className="border-b border-slate-200 pb-3.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-slate-600">
              <ShoppingBag className="size-3.5 text-slate-500" />
              Results
            </p>
            <p className="mt-1 text-sm text-slate-500">Recommendation appears here.</p>
          </div>

          {result ? (
            products.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-base font-semibold text-slate-900">No matching products</p>
                <p className="mt-1 text-sm text-slate-600">Try fewer filters.</p>
              </div>
            ) : (
              <div className="mt-3">
                <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-emerald-800">
                        Suggested basket ({products.length} items)
                      </p>
                      <p className="mt-1 text-xs text-emerald-700">
                        Remaining budget: {formatPrice(result.remainingBudget)} from {formatPrice(result.budget)}
                      </p>
                    </div>
                    <p className="text-xl font-bold text-emerald-900">{formatPrice(result.totalCost)}</p>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {products.map((product) => (
                    <ProductRow key={product.productId} product={product} />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addAllToCart}
                  disabled={addingAllToCart}
                  className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
                >
                  {addingAllToCart ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="size-4 animate-spin" />
                      Adding to cart...
                    </span>
                  ) : (
                    'Add all to cart'
                  )}
                </button>
              </div>
            )
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Run Step 3 to see results.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
