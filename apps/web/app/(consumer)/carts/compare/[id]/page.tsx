'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  DollarSign,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Route,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart, useCartComparison, useDeleteCart } from '@/hooks/use-carts';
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

const LABEL_DISPLAY: Record<'cheapest' | 'nearest' | 'fewest_stops', { title: string; subtitle: string }> =
  {
    cheapest: { title: 'Cheapest', subtitle: 'Lowest total cost for your cart' },
    nearest: { title: 'Nearest', subtitle: 'Closest stores to your location' },
    fewest_stops: { title: 'Fewest Stops', subtitle: 'Minimum stores to visit' },
  };

const OPTION_COLOR: Record<'cheapest' | 'nearest' | 'fewest_stops', string> = {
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

function AssignmentRow({
  assignment,
  product,
  accentColor,
}: {
  assignment: ComparisonAssignment;
  product: Product | undefined;
  accentColor: string;
}) {
  const imageUrl = resolveImageUri(product?.imageUrl);
  const productName = assignment.productName || product?.name || 'Product';

  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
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
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold" style={{ color: accentColor }}>
          {formatMoney(assignment.lineTotal)}
        </p>
        <p className="text-xs text-slate-500">RM {Number(assignment.price).toFixed(2)}/unit</p>
      </div>
    </div>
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
  const router = useRouter();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const cartId = rawId ?? '';
  const hasGeolocationSupport = typeof navigator !== 'undefined' && !!navigator.geolocation;

  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationDenied, setLocationDenied] = useState(!hasGeolocationSupport);
  const [locationLoading, setLocationLoading] = useState(hasGeolocationSupport);
  const [userSelectedLabel, setUserSelectedLabel] = useState<
    'cheapest' | 'nearest' | 'fewest_stops' | null
  >(null);
  const [expandedStores, setExpandedStores] = useState<Set<string>>(new Set());

  const { data: cart, isLoading: cartLoading } = useCart(cartId);
  const { data: compareData, isLoading: compareLoading } = useCartComparison(cartId, location);
  const createSpending = useCreateSpending();
  const deleteCart = useDeleteCart();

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

  const options = useMemo(() => {
    if (!compareData) return [];
    const list: ComparisonOption[] = [];
    if (compareData.cheapest) list.push(compareData.cheapest);
    if (compareData.nearest) list.push(compareData.nearest);
    if (compareData.fewestStops) list.push(compareData.fewestStops);
    return list;
  }, [compareData]);

  const selectedLabel = userSelectedLabel ?? options[0]?.label ?? null;
  const selectedOption = useMemo(
    () => options.find((option) => option.label === selectedLabel) ?? null,
    [options, selectedLabel],
  );

  const allOptionProductIds = useMemo(
    () => [...new Set(options.flatMap((option) => option.assignments.map((item) => item.productId)))],
    [options],
  );
  const { data: productMap, isLoading: productsLoading } = useProductsByIds(allOptionProductIds);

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
        await deleteCart.mutateAsync(cartId);
        toast.success('Spending recorded and cart cleared.');
      } catch (err) {
        toast.error(
          err instanceof Error
            ? `Spending recorded, but cart was not removed: ${err.message}`
            : 'Spending recorded, but cart was not removed.',
        );
      }
      router.push('/analytics');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record spending');
    }
  }

  const isLoading = cartLoading || locationLoading || compareLoading || productsLoading;
  const isSaving = createSpending.isPending || deleteCart.isPending;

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
            {cart.items.length} item{cart.items.length === 1 ? '' : 's'} in your cart |{' '}
            {options.length === 1
              ? 'One optimal combination found'
              : `${options.length} options - compare price, distance and stops`}
          </p>
        </section>

        <section className="mt-5 space-y-3">
          {options.map((option) => {
            const display = LABEL_DISPLAY[option.label];
            const color = OPTION_COLOR[option.label];
            const isSelected = selectedLabel === option.label;
            const storeGroups = groupAssignmentsByStore(option);

            const tradeoffParts: string[] = [];
            if (option.extraCostVsCheapest != null && option.extraCostVsCheapest > 0) {
              tradeoffParts.push(`${formatMoney(option.extraCostVsCheapest)} more expensive`);
            }
            if (option.extraDistanceKm != null && option.extraDistanceKm > 0) {
              tradeoffParts.push(`${formatDistance(option.extraDistanceKm)} farther`);
            }
            if (option.extraStopsVsFewest != null && option.extraStopsVsFewest > 0) {
              tradeoffParts.push(
                `${option.extraStopsVsFewest} extra stop${option.extraStopsVsFewest === 1 ? '' : 's'}`,
              );
            }
            const tradeoffText = tradeoffParts.length > 0 ? tradeoffParts.join(' | ') : 'No trade-offs';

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
                        {option.tags.length > 1 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {option.tags
                              .filter((tag) => tag !== option.label)
                              .map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                  style={{
                                    color: OPTION_COLOR[tag],
                                    backgroundColor: `${OPTION_COLOR[tag]}20`,
                                  }}
                                >
                                  {LABEL_DISPLAY[tag].title}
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

                <div
                  className="mt-3 rounded-lg border px-3 py-2 text-sm font-medium text-slate-700"
                  style={{
                    borderColor: isSelected ? `${color}50` : '#e2e8f0',
                    backgroundColor: isSelected ? `${color}12` : '#f8fafc',
                  }}
                >
                  {tradeoffText}
                </div>

                <p className="mt-3 text-xs text-slate-600">
                  {storeGroups.length === 1 ? 'Single-store checkout' : 'Multi-stop split available'}
                </p>

                {isSelected && (
                  <div className="mt-3 space-y-2">
                    {storeGroups.map((group) => {
                      const storeKey = `${option.label}-${group.supermarketId}`;
                      const isOpen = expandedStores.has(storeKey);
                      const storeTotal = group.assignments.reduce((sum, item) => sum + item.lineTotal, 0);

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
                            <span className="inline-flex size-7 items-center justify-center rounded-md bg-slate-100 text-slate-700">
                              <Store className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-900">{group.storeName}</p>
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
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </div>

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
