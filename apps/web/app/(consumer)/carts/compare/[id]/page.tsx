'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  DollarSign,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Route,
  Store,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart, useCartComparison, useDeleteCart, useRemoveCartItem } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { useCreateSpending } from '@/hooks/use-spending';
import { API_BASE_URL } from '@/lib/constants';
import type { ComparisonAssignment, ComparisonOption, CreateSpendingInput, Product } from '@/types';

type StoreGroup = {
  supermarketId: string;
  supermarketName: string;
  storeName: string;
  distanceKm: number | null;
  assignments: ComparisonAssignment[];
};

const LABEL_DISPLAY: Record<string, { title: string; subtitle: string }> = {
  cheapest: { title: 'Cheapest', subtitle: 'Lowest total cost for your cart' },
  nearest: { title: 'Nearest', subtitle: 'Closest stores to your location' },
  fewest_stops: { title: 'Fewest Stops', subtitle: 'Visit the fewest stores possible' },
  nearest_fewest_stops: {
    title: 'Nearest and Fewest Stops',
    subtitle: 'Closest stores with the fewest stops',
  },
  cheapest_fewest_stops: {
    title: 'Cheapest and Fewest Stops',
    subtitle: 'Lowest cost with the fewest stops',
  },
};

const OPTION_COLOR: Record<string, string> = {
  cheapest: '#0d9488',
  nearest: '#6366f1',
  fewest_stops: '#0ea5e9',
};

function resolveImageUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function formatMoney(value: number) {
  return `RM ${value.toFixed(2)}`;
}

function formatDistance(km: number | null | undefined) {
  if (km == null || !Number.isFinite(km)) return 'Unknown';
  return `${km.toFixed(1)} km`;
}

function getSupermarketLogoPath(name: string | null | undefined): string | null {
  const n = name?.trim().toLowerCase();
  if (!n) return null;
  if (n.includes('aeon')) return '/supermarkets/aeon.jpg';
  if (n.includes('jaya') && n.includes('grocer')) return '/supermarkets/jayagrocer.png';
  if (n.includes('lotus')) return '/supermarkets/lotus.png';
  if (n.includes('midas')) return '/supermarkets/midasmart.png';
  if (n.includes('mydin')) return '/supermarkets/mydin.png';
  return null;
}

function groupAssignmentsByStore(option: ComparisonOption): StoreGroup[] {
  const storeBySupermarketId = new Map(option.stores.map((store) => [store.supermarketId, store]));
  const grouped = new Map<string, StoreGroup>();

  for (const assignment of option.assignments) {
    let group = grouped.get(assignment.assignedSupermarketId);
    if (!group) {
      const store = storeBySupermarketId.get(assignment.assignedSupermarketId);
      group = {
        supermarketId: assignment.assignedSupermarketId,
        supermarketName: assignment.assignedSupermarketName,
        storeName: store?.storeName ?? assignment.assignedSupermarketName,
        distanceKm: store?.distanceKm ?? null,
        assignments: [],
      };
      grouped.set(assignment.assignedSupermarketId, group);
    }
    group.assignments.push(assignment);
  }

  return Array.from(grouped.values());
}

type PerProductPrice = {
  supermarketName: string;
  price: number;
};

function ItemPriceComparison({
  productId,
  productName,
  perProductPrices,
  onClose,
}: {
  productId: string;
  productName: string;
  perProductPrices: Map<string, PerProductPrice[]>;
  onClose: () => void;
}) {
  const entries = perProductPrices.get(productId) ?? [];
  if (entries.length === 0) return null;

  const sorted = [...entries].sort((a, b) => a.price - b.price);
  const maxPrice = sorted[sorted.length - 1]?.price ?? 1;
  const minPrice = sorted[0]?.price ?? 0;
  const hasDifferentPrices = sorted.length > 1 && maxPrice !== minPrice;

  const BAR_COLORS = [
    '#0d9488', // teal-600
    '#14b8a6', // teal-400
    '#2dd4bf', // teal-300
    '#5eead4', // teal-200
    '#99f6e4', // teal-100
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="mx-4 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900">{productName}</p>
            <p className="mt-0.5 text-xs text-slate-500">Price across supermarkets</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-2">
          {sorted.map((entry, idx) => {
            const barWidth = maxPrice > 0 ? Math.max((entry.price / maxPrice) * 100, 12) : 12;
            const barColor = BAR_COLORS[Math.min(idx, BAR_COLORS.length - 1)];
            const isCheapest = idx === 0 && hasDifferentPrices;
            const logoPath = getSupermarketLogoPath(entry.supermarketName);

            return (
              <div key={entry.supermarketName} className="flex items-center gap-2.5">
                {logoPath ? (
                  <span className="inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
                    <img src={logoPath} alt="" className="h-full w-full object-contain" />
                  </span>
                ) : (
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100">
                    <Store className="size-3.5 text-slate-500" />
                  </span>
                )}
                <span className="w-28 shrink-0 truncate text-sm font-medium text-slate-700">
                  {entry.supermarketName}
                </span>
                <div className="relative h-6 min-w-0 flex-1">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${barWidth}%`, backgroundColor: barColor }}
                  />
                </div>
                <span className="w-18 shrink-0 text-right text-sm font-semibold text-slate-800">
                  {formatMoney(entry.price)}
                </span>
                {isCheapest && (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Lowest
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {hasDifferentPrices && (
          <p className="mt-3 text-xs text-slate-400">
            {formatMoney(maxPrice - minPrice)} price difference across {sorted.length} supermarkets
          </p>
        )}
        {!hasDifferentPrices && sorted.length > 1 && (
          <p className="mt-3 text-xs text-slate-400">
            Same price across all {sorted.length} supermarkets
          </p>
        )}
      </div>
    </div>
  );
}

function AssignmentRow({
  assignment,
  product,
  accentColor,
  onToggle,
}: {
  assignment: ComparisonAssignment;
  product: Product | undefined;
  accentColor: string;
  onToggle: () => void;
}) {
  const imageUrl = resolveImageUri(product?.imageUrl);
  const productName = assignment.productName || product?.name || 'Product';

  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/30 cursor-pointer"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
        {imageUrl ? (
          <img src={imageUrl} alt={productName} className="h-full w-full object-cover" />
        ) : (
          <Package className="size-4" style={{ color: accentColor }} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold text-slate-900">{productName}</p>
        <p className="mt-1 text-xs text-slate-500">
          Qty: {assignment.quantity}
          {assignment.brand ? ` | ${assignment.brand}` : ''}
          {' · Compare prices'}
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold" style={{ color: accentColor }}>
          {formatMoney(assignment.lineTotal)}
        </p>
        <p className="text-xs text-slate-500">RM {Number(assignment.price).toFixed(2)}/unit</p>
      </div>
    </button>
  );
}

function ComparisonSkeleton() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-44 rounded" />
        <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
        <div className="mt-5 space-y-3">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function CartComparisonPage() {
  const params = useParams<{ id: string | string[] }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const cartId = rawId ?? '';
  const hasGeolocationSupport = typeof navigator !== 'undefined' && !!navigator.geolocation;

  const selectedCartItemIds = useMemo(() => {
    const raw = searchParams.get('items');
    if (!raw) return null;
    return new Set(raw.split(',').filter(Boolean));
  }, [searchParams]);

  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationDenied, setLocationDenied] = useState(!hasGeolocationSupport);
  const [locationLoading, setLocationLoading] = useState(hasGeolocationSupport);
  const [userSelectedLabel, setUserSelectedLabel] = useState<
    'cheapest' | 'nearest' | 'fewest_stops' | null
  >(null);
  const [expandedStores, setExpandedStores] = useState<Set<string>>(new Set());
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  const { data: cart, isLoading: cartLoading } = useCart(cartId);
  const { data: compareData, isLoading: compareLoading } = useCartComparison(cartId, location);
  const createSpending = useCreateSpending();
  const deleteCart = useDeleteCart();
  const removeCartItem = useRemoveCartItem();

  useEffect(() => {
    if (!hasGeolocationSupport) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationDenied(false);
        setLocationLoading(false);
      },
      () => {
        setLocationDenied(true);
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 12_000,
        maximumAge: 300_000,
      },
    );
  }, [hasGeolocationSupport]);

  const selectedProductIds = useMemo(() => {
    if (!selectedCartItemIds || !cart) return null;
    const ids = new Set<string>();
    for (const item of cart.items) {
      if (selectedCartItemIds.has(item.cartItemId)) ids.add(item.productId);
    }
    return ids;
  }, [selectedCartItemIds, cart]);

  const options = useMemo(() => {
    if (!compareData) return [];
    const list: ComparisonOption[] = [];
    if (compareData.cheapest) list.push(compareData.cheapest);
    if (compareData.nearest) list.push(compareData.nearest);
    if (compareData.fewestStops) list.push(compareData.fewestStops);

    if (!selectedProductIds) return list;

    return list.map((option) => {
      const filteredAssignments = option.assignments.filter((a) =>
        selectedProductIds.has(a.productId),
      );
      const newTotalCost = roundMoney(filteredAssignments.reduce((sum, a) => sum + a.lineTotal, 0));
      return { ...option, assignments: filteredAssignments, totalCost: newTotalCost };
    });
  }, [compareData, selectedProductIds]);

  useEffect(() => {
    if (options.length === 0) return;
    const allStoreKeys = new Set<string>();
    for (const option of options) {
      const groups = groupAssignmentsByStore(option);
      for (const group of groups) {
        allStoreKeys.add(`${option.label}-${group.supermarketId}`);
      }
    }
    setExpandedStores(allStoreKeys);
  }, [options]);

  const selectedLabel = userSelectedLabel ?? options[0]?.label ?? null;
  const selectedOption = useMemo(
    () => options.find((option) => option.label === selectedLabel) ?? null,
    [options, selectedLabel],
  );

  const allOptionProductIds = useMemo(
    () => [
      ...new Set(options.flatMap((option) => option.assignments.map((item) => item.productId))),
    ],
    [options],
  );

  const perProductPrices = useMemo(() => {
    const map = new Map<string, PerProductPrice[]>();
    for (const option of options) {
      for (const a of option.assignments) {
        let list = map.get(a.productId);
        if (!list) {
          list = [];
          map.set(a.productId, list);
        }
        const price = Number(a.price);
        if (!list.some((e) => e.supermarketName === a.assignedSupermarketName)) {
          list.push({ supermarketName: a.assignedSupermarketName, price });
        }
      }
    }
    return map;
  }, [options]);

  const toggleProductExpanded = useCallback((productId: string) => {
    setExpandedProductId((prev) => (prev === productId ? null : productId));
  }, []);
  const { data: productMap, isLoading: productsLoading } = useProductsByIds(allOptionProductIds);

  const expandedProductName = useMemo(() => {
    if (!expandedProductId) return '';
    const product = productMap?.get(expandedProductId);
    if (product?.name) return product.name;
    for (const option of options) {
      for (const a of option.assignments) {
        if (a.productId === expandedProductId) return a.productName || 'Product';
      }
    }
    return 'Product';
  }, [expandedProductId, productMap, options]);

  async function handleRecordSpending() {
    if (!selectedOption) {
      toast.error('Choose an option before recording spending.');
      return;
    }

    const validItems = selectedOption.assignments
      .map((assignment) => {
        if (
          !Number.isFinite(assignment.quantity) ||
          assignment.quantity <= 0 ||
          !Number.isFinite(assignment.lineTotal) ||
          assignment.lineTotal <= 0
        ) {
          return null;
        }
        const lineTotal = roundMoney(assignment.lineTotal);
        const unitPrice = roundMoney(lineTotal / assignment.quantity);
        return {
          productId: assignment.productId,
          quantity: assignment.quantity,
          unitPrice,
          lineTotal,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item != null);

    if (validItems.length === 0) {
      toast.error('No valid items found in selected option.');
      return;
    }

    const payload: CreateSpendingInput = {
      storeId: selectedOption.stores[0]?.nearestStoreId,
      occurredAt: new Date().toISOString().slice(0, 10),
      totalAmount: roundMoney(validItems.reduce((sum, item) => sum + item.lineTotal, 0)),
      currency: 'MYR',
      source: 'manual',
      items: validItems,
    };

    try {
      await createSpending.mutateAsync(payload);
      try {
        if (selectedCartItemIds && selectedCartItemIds.size > 0) {
          for (const itemId of selectedCartItemIds) {
            await removeCartItem.mutateAsync({ cartId, itemId });
          }
          toast.success('Spending recorded and selected items removed from cart.');
        } else {
          await deleteCart.mutateAsync(cartId);
          toast.success('Spending recorded and cart cleared.');
        }
      } catch (err) {
        toast.error(
          err instanceof Error
            ? `Spending recorded, but items could not be removed: ${err.message}`
            : 'Spending recorded, but items could not be removed.',
        );
      }
      router.push('/analytics');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record spending');
    }
  }

  const isLoading = cartLoading || locationLoading || compareLoading || productsLoading;
  const isSaving = createSpending.isPending || deleteCart.isPending || removeCartItem.isPending;

  if (isLoading) return <ComparisonSkeleton />;

  if (locationDenied) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-6 py-8 text-center">
            <h1 className="text-xl font-semibold text-amber-900">Location Required</h1>
            <p className="mt-2 text-sm text-amber-900">
              We need your location to compare nearby supermarkets.
            </p>
            <Button asChild className="mt-5 rounded-xl bg-emerald-700 hover:bg-emerald-800">
              <Link href="/carts">Back to Cart</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!cart || options.length === 0) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
            <h1 className="text-xl font-semibold text-slate-900">No comparison data yet</h1>
            <p className="mt-2 text-sm text-slate-600">
              Nearby stores currently do not cover all products in this cart.
            </p>
            <Button asChild className="mt-5 rounded-xl bg-emerald-700 hover:bg-emerald-800">
              <Link href="/carts">Back to Cart</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-44 pt-4 sm:px-6 lg:px-8">
        <Link
          href="/carts"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-800 hover:text-emerald-900"
        >
          Back to cart
        </Link>

        <section className="mt-3 overflow-hidden rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(15,23,42,0.08)] sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
            Price Comparison
          </p>
          <h1 className="mt-2 font-display text-[1.8rem] font-bold leading-tight tracking-tight text-slate-950">
            {cart.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {selectedCartItemIds
              ? `Comparing ${selectedCartItemIds.size} of ${cart.items.length} item${cart.items.length === 1 ? '' : 's'}`
              : `${cart.items.length} item${cart.items.length === 1 ? '' : 's'} in your cart`}
            {' | '}
            {options.length === 1
              ? 'One optimal combination found'
              : `${options.length} options - compare price, distance and stops`}
          </p>
        </section>

        <section className="mt-5 space-y-3">
          {options.map((option) => {
            const hasFewestStopsMerge =
              option.tags &&
              option.label !== 'fewest_stops' &&
              option.tags.includes('fewest_stops') &&
              (option.label === 'nearest' || option.label === 'cheapest');
            const combinedKey = hasFewestStopsMerge ? `${option.label}_fewest_stops` : option.label;
            const display = LABEL_DISPLAY[combinedKey] ??
              LABEL_DISPLAY[option.label] ?? { title: option.label, subtitle: '' };
            const color = OPTION_COLOR[option.label] ?? '#0d9488';
            const isSelected = selectedLabel === option.label;
            const storeGroups = groupAssignmentsByStore(option);

            const tradeoffParts: string[] = [];
            if (option.extraCostVsCheapest != null && option.extraCostVsCheapest > 0) {
              tradeoffParts.push(`+${formatMoney(option.extraCostVsCheapest)}`);
            }
            if (option.extraDistanceKm != null && option.extraDistanceKm > 0) {
              tradeoffParts.push(`+${formatDistance(option.extraDistanceKm)}`);
            }
            if (option.extraStopsVsFewest != null && option.extraStopsVsFewest > 0) {
              tradeoffParts.push(
                `+${option.extraStopsVsFewest} stop${option.extraStopsVsFewest === 1 ? '' : 's'}`,
              );
            }
            const tradeoffText = tradeoffParts.length > 0 ? tradeoffParts.join('  ·  ') : null;

            const icon =
              option.label === 'cheapest' ? (
                <DollarSign className="size-4" />
              ) : option.label === 'nearest' ? (
                <Navigation className="size-4" />
              ) : (
                <Route className="size-4" />
              );

            return (
              <article
                key={option.label}
                className={`rounded-2xl border p-4 transition-colors ${
                  isSelected ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setUserSelectedLabel(option.label)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className="inline-flex size-8 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: color }}
                      >
                        {icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-slate-900">{display.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{display.subtitle}</p>
                        {tradeoffText && (
                          <p className="mt-1 text-xs font-medium" style={{ color: '#F59E0B' }}>
                            {tradeoffText}
                          </p>
                        )}
                        {option.tags.filter(
                          (tag) =>
                            tag !== option.label &&
                            !(hasFewestStopsMerge && tag === 'fewest_stops'),
                        ).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {option.tags
                              .filter(
                                (tag) =>
                                  tag !== option.label &&
                                  !(hasFewestStopsMerge && tag === 'fewest_stops'),
                              )
                              .map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                  style={{
                                    color: OPTION_COLOR[tag] ?? color,
                                    backgroundColor: `${OPTION_COLOR[tag] ?? color}20`,
                                  }}
                                >
                                  {LABEL_DISPLAY[tag]?.title ?? tag}
                                </span>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-bold" style={{ color }}>
                        {formatMoney(option.totalCost)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">Total Distance</p>
                      <p className="text-sm font-semibold" style={{ color }}>
                        {formatDistance(option.totalDistanceKm)}
                      </p>
                    </div>
                  </div>
                </button>

                <p className="mt-3 text-xs text-slate-600">
                  {storeGroups.length === 1
                    ? 'Single-store checkout'
                    : 'Multi-stop split available'}
                </p>

                <div className="mt-3 space-y-2">
                  {storeGroups.map((group) => {
                    const storeKey = `${option.label}-${group.supermarketId}`;
                    const isOpen = expandedStores.has(storeKey);
                    const storeTotal = group.assignments.reduce(
                      (sum, item) => sum + item.lineTotal,
                      0,
                    );

                    return (
                      <div
                        key={storeKey}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStores((prev) => {
                              const next = new Set(prev);
                              if (next.has(storeKey)) next.delete(storeKey);
                              else next.add(storeKey);
                              return next;
                            })
                          }
                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                        >
                          {(() => {
                            const logoPath = getSupermarketLogoPath(group.supermarketName);
                            return logoPath ? (
                              <span className="inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-100 bg-white">
                                <img
                                  src={logoPath}
                                  alt={group.supermarketName}
                                  className="h-full w-full object-contain"
                                />
                              </span>
                            ) : (
                              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
                                <Store className="size-4" />
                              </span>
                            );
                          })()}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {group.storeName}
                            </p>
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="size-3.5" />
                              {formatDistance(group.distanceKm)} | {group.assignments.length} item
                              {group.assignments.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold" style={{ color }}>
                              {formatMoney(storeTotal)}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="size-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="size-4 text-slate-500" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="border-t border-slate-200 px-3 py-2.5">
                            <div className="space-y-2">
                              {group.assignments.map((assignment) => (
                                <AssignmentRow
                                  key={`${assignment.productId}-${assignment.assignedSupermarketId}`}
                                  assignment={assignment}
                                  product={productMap.get(assignment.productId)}
                                  accentColor={color}
                                  onToggle={() => toggleProductExpanded(assignment.productId)}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </section>

        <div className="mx-auto mt-6 flex max-w-2xl items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Info className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <div className="space-y-1.5 text-xs leading-relaxed text-amber-700">
            <p>
              <span className="font-semibold">Disclaimer:</span> Prices are sourced from online data
              and may differ from in-store prices or be delayed. Please verify at the store.
            </p>
            <p>
              <span className="font-semibold">Note:</span> We only compare against supermarkets
              listed in our system. This is for reference only — you can always shop at other
              supermarkets not listed here.
            </p>
          </div>
        </div>
      </div>

      {expandedProductId && (
        <ItemPriceComparison
          productId={expandedProductId}
          productName={expandedProductName}
          perProductPrices={perProductPrices}
          onClose={() => setExpandedProductId(null)}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200/70 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Selected</p>
              <p className="truncate text-sm font-semibold text-slate-900">
                {selectedOption ? LABEL_DISPLAY[selectedOption.label].title : 'Choose an option'}
              </p>
              {selectedOption && (
                <p className="text-xs text-slate-500">
                  {selectedOption.storeCount} stop{selectedOption.storeCount === 1 ? '' : 's'} |{' '}
                  {selectedOption.assignments.length} item
                  {selectedOption.assignments.length === 1 ? '' : 's'}
                </p>
              )}
            </div>
            {selectedOption && (
              <div className="shrink-0 text-right">
                <p className="text-xs text-slate-500">Total</p>
                <p className="text-base font-bold text-emerald-800">
                  {formatMoney(selectedOption.totalCost)}
                </p>
              </div>
            )}
          </div>

          <Button
            type="button"
            onClick={handleRecordSpending}
            disabled={!selectedOption || isSaving}
            className="h-12 w-full rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:bg-emerald-700/65"
          >
            {isSaving ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                Recording...
              </span>
            ) : (
              'Record Spending'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
