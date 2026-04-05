'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useCart,
  useCheckAvailability,
  useMyCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { API_BASE_URL } from '@/lib/constants';
import type { CartItem, Product, UnavailableItem } from '@/types';

function resolveImageUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

function CartItemCard({
  item,
  product,
  isBusy,
  isSelected,
  onToggleSelect,
  onIncrease,
  onDecrease,
  onRemove,
}: {
  item: CartItem;
  product: Product | undefined;
  isBusy: boolean;
  isSelected: boolean;
  onToggleSelect: (item: CartItem) => void;
  onIncrease: (item: CartItem) => void;
  onDecrease: (item: CartItem) => void;
  onRemove: (item: CartItem) => void;
}) {
  const imageUrl = resolveImageUri(product?.imageUrl);
  const productName = product?.name ?? 'Loading product...';

  return (
    <article
      className={`rounded-2xl border p-4 shadow-[0_8px_20px_rgba(15,23,42,0.05)] ${isSelected ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleSelect(item)}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'}`}
            aria-label={`${isSelected ? 'Deselect' : 'Select'} ${productName}`}
          >
            {isSelected && <Check className="size-3.5" />}
          </button>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
            {imageUrl ? (
              <img src={imageUrl} alt={productName} className="h-full w-full object-cover" />
            ) : (
              <span className="text-xl font-bold text-emerald-800/50">
                {productName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <Link
              href={`/products/${item.productId}`}
              className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-emerald-800"
            >
              {productName}
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              Qty: {item.quantity}
              {product?.brand ? ` | ${product.brand}` : ''}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-9 w-9 border-slate-300"
            disabled={isBusy}
            onClick={() => onDecrease(item)}
            aria-label={`Decrease quantity for ${productName}`}
          >
            <Minus className="size-4" />
          </Button>
          <span className="inline-flex min-w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-sm font-semibold text-slate-800">
            {item.quantity}
          </span>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-9 w-9 border-slate-300"
            disabled={isBusy}
            onClick={() => onIncrease(item)}
            aria-label={`Increase quantity for ${productName}`}
          >
            <Plus className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-9 w-9 text-rose-700 hover:bg-rose-50 hover:text-rose-700"
            disabled={isBusy}
            onClick={() => onRemove(item)}
            aria-label={`Remove ${productName} from cart`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </article>
  );
}

function UnavailableItemCard({
  item,
  product,
  isBusy,
  onRemove,
}: {
  item: UnavailableItem;
  product: Product | undefined;
  isBusy: boolean;
  onRemove: (item: UnavailableItem) => void;
}) {
  const imageUrl = resolveImageUri(product?.imageUrl);

  return (
    <article className="rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-[0_8px_20px_rgba(15,23,42,0.05)]">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-rose-100">
          {imageUrl ? (
            <img src={imageUrl} alt={item.productName} className="h-full w-full object-cover" />
          ) : (
            <Package className="size-5 text-rose-600" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold text-slate-900">{item.productName}</p>
          <p className="mt-1 text-xs text-slate-500">
            {item.brand ? `${item.brand} | ` : ''}Qty: {item.quantity}
          </p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-9 w-9 text-rose-700 hover:bg-rose-100 hover:text-rose-700"
          disabled={isBusy}
          onClick={() => onRemove(item)}
          aria-label={`Remove unavailable ${item.productName}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </article>
  );
}

function CartPageSkeleton() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-36 rounded" />
        <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
        <div className="mt-5 space-y-3">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function CartsPage() {
  const router = useRouter();
  const { data: myCart, isLoading: cartMetaLoading } = useMyCart();
  const cartId = myCart?.cartId ?? '';
  const { data: cartDetail, isLoading: cartDetailLoading, refetch: refetchCart } = useCart(cartId);
  const updateCartItem = useUpdateCartItem();
  const removeCartItem = useRemoveCartItem();
  const checkAvailability = useCheckAvailability();

  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [availabilityRadiusKm, setAvailabilityRadiusKm] = useState(15);
  const [unavailableItems, setUnavailableItems] = useState<UnavailableItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  const items = useMemo(() => cartDetail?.items ?? [], [cartDetail?.items]);
  const totalItems = items.reduce((sum, item) => sum + Math.max(item.quantity, 0), 0);
  const itemSignature = useMemo(
    () => items.map((item) => `${item.cartItemId}:${item.quantity}`).join('|'),
    [items],
  );
  const unavailableProductIds = useMemo(
    () => new Set(unavailableItems.map((item) => item.productId)),
    [unavailableItems],
  );
  const availableItems = useMemo(
    () => items.filter((item) => !unavailableProductIds.has(item.productId)),
    [items, unavailableProductIds],
  );
  const productIdsForFetch = useMemo(
    () => [
      ...new Set([
        ...items.map((item) => item.productId),
        ...unavailableItems.map((u) => u.productId),
      ]),
    ],
    [items, unavailableItems],
  );
  const { data: productMap } = useProductsByIds(productIdsForFetch);

  const isMutating = updateCartItem.isPending || removeCartItem.isPending;
  const hasUnavailableItems = availabilityChecked && unavailableItems.length > 0;
  const selectedCount = selectedItems.size;
  const compareDisabled =
    !cartId ||
    items.length === 0 ||
    selectedCount === 0 ||
    checkingAvailability ||
    hasUnavailableItems ||
    locationDenied;

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationDenied(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationDenied(false);
      },
      () => setLocationDenied(true),
      {
        enableHighAccuracy: false,
        timeout: 12_000,
        maximumAge: 300_000,
      },
    );
  }, []);

  useEffect(() => {
    let canceled = false;

    async function runAvailabilityCheck() {
      if (!cartId || !userLocation) return;

      if (items.length === 0) {
        setUnavailableItems([]);
        setAvailabilityChecked(true);
        return;
      }

      setCheckingAvailability(true);
      try {
        const result = await checkAvailability.mutateAsync({
          cartId,
          lat: userLocation.latitude,
          lon: userLocation.longitude,
        });

        if (canceled) return;
        setUnavailableItems(result.unavailable);
        setAvailabilityRadiusKm(result.radiusKm);
        setAvailabilityChecked(true);
      } catch {
        if (canceled) return;
        setAvailabilityChecked(true);
      } finally {
        if (!canceled) setCheckingAvailability(false);
      }
    }

    void runAvailabilityCheck();

    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartId, userLocation?.latitude, userLocation?.longitude, itemSignature]);

  async function handleIncrease(item: CartItem) {
    if (!cartId) return;
    try {
      await updateCartItem.mutateAsync({
        cartId,
        itemId: item.cartItemId,
        data: { quantity: item.quantity + 1 },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update quantity');
    }
  }

  async function handleDecrease(item: CartItem) {
    if (!cartId) return;
    try {
      if (item.quantity <= 1) {
        await removeCartItem.mutateAsync({ cartId, itemId: item.cartItemId });
        setUnavailableItems((prev) => prev.filter((u) => u.cartItemId !== item.cartItemId));
        return;
      }

      await updateCartItem.mutateAsync({
        cartId,
        itemId: item.cartItemId,
        data: { quantity: item.quantity - 1 },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update quantity');
    }
  }

  async function handleRemove(item: CartItem) {
    if (!cartId) return;
    try {
      await removeCartItem.mutateAsync({ cartId, itemId: item.cartItemId });
      setUnavailableItems((prev) => prev.filter((u) => u.cartItemId !== item.cartItemId));
      setSelectedItems((prev) => {
        const next = new Set(prev);
        next.delete(item.cartItemId);
        return next;
      });
      toast.success('Item removed from cart');
      void refetchCart();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove item');
    }
  }

  async function handleRemoveUnavailable(item: UnavailableItem) {
    if (!cartId) return;
    try {
      await removeCartItem.mutateAsync({ cartId, itemId: item.cartItemId });
      setUnavailableItems((prev) => prev.filter((u) => u.cartItemId !== item.cartItemId));
      toast.success('Unavailable item removed');
      void refetchCart();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove unavailable item');
    }
  }

  async function handleRemoveAllUnavailable() {
    if (!cartId || unavailableItems.length === 0) return;
    try {
      for (const item of unavailableItems) {
        await removeCartItem.mutateAsync({ cartId, itemId: item.cartItemId });
      }
      setUnavailableItems([]);
      toast.success('All unavailable items removed');
      void refetchCart();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove unavailable items');
    }
  }

  function handleToggleSelect(item: CartItem) {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(item.cartItemId)) next.delete(item.cartItemId);
      else next.add(item.cartItemId);
      return next;
    });
  }

  function handleSelectAll() {
    if (selectedItems.size === availableItems.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(availableItems.map((item) => item.cartItemId)));
    }
  }

  function handleCompareClick() {
    if (!cartId || selectedCount === 0) return;
    const params = new URLSearchParams();
    params.set('items', Array.from(selectedItems).join(','));
    router.push(`/carts/compare/${cartId}?${params.toString()}`);
  }

  if (cartMetaLoading || (cartId && cartDetailLoading)) return <CartPageSkeleton />;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-40 pt-4 sm:px-6 lg:px-8">
        <Link
          href="/browse"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-800 hover:text-emerald-900"
        >
          <ArrowLeft className="size-4" />
          Continue browsing
        </Link>

        <section className="mt-3 overflow-hidden rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(15,23,42,0.08)] sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                Your Shopping Cart
              </p>
              <h1 className="mt-2 font-display text-[1.8rem] font-bold leading-tight tracking-tight text-slate-950">
                My Cart
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {totalItems} item{totalItems === 1 ? '' : 's'} in your cart
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adjust quantities, then compare prices across retailers.
              </p>
            </div>
          </div>
        </section>

        {locationDenied && (
          <section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-semibold">Location access denied.</p>
            <p className="mt-1">
              Enable it in browser settings to run availability checks and compare nearby stores.
            </p>
          </section>
        )}

        {checkingAvailability && (
          <section className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <Loader2 className="size-4 animate-spin" />
            Checking item availability near you...
          </section>
        )}

        {items.length === 0 ? (
          <section className="mt-5 rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center shadow-[0_8px_20px_rgba(15,23,42,0.05)]">
            <p className="text-lg font-semibold text-slate-900">Your cart is empty</p>
            <p className="mt-2 text-sm text-slate-600">
              Add products from the detail page and they will appear here.
            </p>
            <Button asChild className="mt-5 rounded-xl bg-emerald-700 hover:bg-emerald-800">
              <Link href="/browse">Browse Products</Link>
            </Button>
          </section>
        ) : (
          <>
            <section className="mt-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">
                  {availableItems.length} available item{availableItems.length === 1 ? '' : 's'}
                </p>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  {selectedItems.size === availableItems.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              {availableItems.map((item) => (
                <CartItemCard
                  key={item.cartItemId}
                  item={item}
                  product={productMap.get(item.productId)}
                  isBusy={isMutating}
                  isSelected={selectedItems.has(item.cartItemId)}
                  onToggleSelect={handleToggleSelect}
                  onIncrease={handleIncrease}
                  onDecrease={handleDecrease}
                  onRemove={handleRemove}
                />
              ))}
            </section>

            {hasUnavailableItems && (
              <section className="mt-8">
                <div className="mb-4 border-t border-slate-300 pt-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex size-7 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                        <AlertTriangle className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-rose-800">Unavailable Items</p>
                        <p className="text-xs text-slate-600">
                          {unavailableItems.length} item{unavailableItems.length === 1 ? '' : 's'}{' '}
                          not found nearby
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isMutating}
                      onClick={handleRemoveAllUnavailable}
                      className="border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      Remove All
                    </Button>
                  </div>

                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    <p className="flex-1">
                      These items are not stocked at any store within{' '}
                      <span className="font-semibold">{availabilityRadiusKm} km</span> of your
                      location.
                    </p>
                    <Link
                      href="/preferences"
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                    >
                      <Settings className="size-3.5" />
                      Change Radius
                    </Link>
                  </div>
                </div>

                <div className="space-y-3">
                  {unavailableItems.map((item) => (
                    <UnavailableItemCard
                      key={item.cartItemId}
                      item={item}
                      product={productMap.get(item.productId)}
                      isBusy={isMutating}
                      onRemove={handleRemoveUnavailable}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200/70 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          {hasUnavailableItems && (
            <p className="mb-2 text-center text-xs font-semibold text-rose-700">
              Remove or adjust unavailable items before comparing.
            </p>
          )}
          <Button
            type="button"
            onClick={handleCompareClick}
            disabled={compareDisabled}
            className="h-12 w-full rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:bg-emerald-700/65"
          >
            {selectedCount > 0 ? `Compare Selected (${selectedCount})` : 'Select Items to Compare'}
          </Button>
        </div>
      </div>
    </div>
  );
}
