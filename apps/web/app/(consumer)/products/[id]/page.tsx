'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueries } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  Info,
  MapPin,
  Minus,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { PriceAlertDialog } from '@/components/consumer/price-alert-dialog';
import { apiClient } from '@/lib/api-client';
import { useProduct } from '@/hooks/use-products';
import { useAddCartItem, useEnsureCart, useMyCart } from '@/hooks/use-carts';
import { useProductListings, useStores, useSupermarkets } from '@/hooks/use-retailers';
import { useCategories } from '@/hooks/use-categories';
import {
  useCurrentPrices,
  useDailyPriceHistory,
  useLatestPrediction,
  usePricePredictions,
} from '@/hooks/use-pricing';
import { getSupermarketLogoUrl } from '@/lib/supermarket-branding';
import { formatPrice } from '@/lib/utils';
import type { ApiResponse, CurrentPrice, PricePrediction, ProductListing } from '@/types';

type SupermarketPriceRow = {
  key: string;
  listingId: string;
  supermarketName: string;
  price: number;
  unitPrice: number | null;
  unitPriceUnit: string | null;
  observedAt: string | null;
  sourceUrl: string | null;
};

type HistoryPoint = {
  date: string;
  label: string;
  price: number;
};

type NearbyStoreRow = {
  storeId: string;
  supermarketId: string;
  supermarketName: string;
  supermarketLogoUrl: string | null;
  name: string;
  address: string | null;
  openingHours: string | null;
  lat: number;
  lon: number;
  distanceKm: number;
};

const NEARBY_STORE_RADIUS_KM = 15;

const DynamicStoreDetailMap = dynamic(
  () => import('@/components/consumer/store-detail-map').then((module) => module.StoreDetailMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[320px] w-full rounded-none" />,
  },
);

function parseNumber(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDateLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
}

function formatDateTime(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatRM(price: number): string {
  return formatPrice(price).replace('RM ', 'RM');
}

function formatPackSize(unitSize: string | null, unitLabel: string | null): string {
  const size = unitSize?.trim() ?? '';
  const label = unitLabel?.trim() ?? '';
  if (!size && !label) return 'N/A';
  if (!size) return label;
  if (!label) return size;

  const sizeLower = size.toLowerCase();
  const labelLower = label.toLowerCase();
  if (sizeLower === labelLower || sizeLower.endsWith(labelLower)) return size;
  return `${size} ${label}`;
}

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistanceKm(distanceKm: number): string {
  return `${distanceKm.toFixed(1)} km`;
}

function trendState(pctChange: number | null): 'up' | 'down' | 'flat' {
  if (pctChange == null) return 'flat';
  if (pctChange > 0.5) return 'up';
  if (pctChange < -0.5) return 'down';
  return 'flat';
}

function TrendChip({ pctChange }: { pctChange: number | null }) {
  const state = trendState(pctChange);
  const value = pctChange ?? 0;

  if (state === 'up') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1 text-[12px] font-semibold text-rose-600">
        <TrendingUp className="size-3.5" />+{value.toFixed(1)}%
      </span>
    );
  }
  if (state === 'down') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[12px] font-semibold text-emerald-700">
        <TrendingDown className="size-3.5" />
        {value.toFixed(1)}%
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 px-2.5 py-1 text-[12px] font-semibold text-slate-600">
      <Minus className="size-3.5" />
      {value.toFixed(1)}%
    </span>
  );
}

function SectionShell({
  id,
  icon,
  title,
  children,
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_20px_rgba(15,23,42,0.05)] sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-slate-100 text-emerald-800">
          {icon}
        </span>
        <h2 className="font-display text-[1.25rem] font-semibold tracking-tight text-slate-950">
          {title}
        </h2>
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </section>
  );
}

function ProductPageSkeleton() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-44 rounded" />
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-[360px] rounded-xl" />
          <Skeleton className="h-[360px] rounded-xl" />
        </div>
        <div className="mt-4 space-y-3">
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-56 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const productId = id ?? '';
  const hasGeolocationSupport = typeof navigator !== 'undefined' && !!navigator.geolocation;
  const [imageErrored, setImageErrored] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(!hasGeolocationSupport);
  const [locationLoading, setLocationLoading] = useState(hasGeolocationSupport);
  const [expandedSupermarkets, setExpandedSupermarkets] = useState<Set<string>>(new Set());
  const [isPriceAlertDialogOpen, setPriceAlertDialogOpen] = useState(false);
  const [selectedNearbyStore, setSelectedNearbyStore] = useState<NearbyStoreRow | null>(null);
  const { data: myCart } = useMyCart();
  const ensureCart = useEnsureCart();
  const addCartItem = useAddCartItem();

  const {
    data: product,
    isLoading: productLoading,
    isError: isProductError,
    error: productError,
  } = useProduct(productId);
  const { data: listingsRes, isLoading: listingsLoading } = useProductListings({
    productId,
    page: 1,
    limit: 100,
  });
  const { data: pricesRes, isLoading: pricesLoading } = useCurrentPrices({
    productId,
    page: 1,
    limit: 100,
  });
  const { data: supermarketsRes } = useSupermarkets({ page: 1, limit: 200 });
  const { data: storesRes, isLoading: storesLoading } = useStores({ page: 1, limit: 1000 });
  const { data: categoriesRes } = useCategories({ page: 1, limit: 100 });
  const { data: predictionsRes, isLoading: predictionsLoadingRaw } = usePricePredictions(productId);
  const { data: latestPredictionRes, isLoading: latestPredictionLoading } =
    useLatestPrediction(productId);

  useEffect(() => {
    if (!hasGeolocationSupport) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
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

  const listingById = useMemo(() => {
    const listings = listingsRes?.data ?? [];
    return new Map<string, ProductListing>(listings.map((l) => [l.productListingId, l]));
  }, [listingsRes?.data]);

  const supermarketNameById = useMemo(() => {
    const stores = supermarketsRes?.data ?? [];
    return new Map<string, string>(stores.map((s) => [s.supermarketId, s.name]));
  }, [supermarketsRes?.data]);

  const listingIds = useMemo(
    () => (listingsRes?.data ?? []).map((l) => l.productListingId),
    [listingsRes?.data],
  );

  const shouldFetchListingPrices =
    !!productId && !pricesLoading && (pricesRes?.data?.length ?? 0) === 0 && listingIds.length > 0;

  const listingPriceQueries = useQueries({
    queries: listingIds.slice(0, 40).map((listingId) => ({
      queryKey: ['current-prices', 'listing', listingId],
      queryFn: () =>
        apiClient.get<ApiResponse<CurrentPrice>>(`/current-prices/listing/${listingId}`),
      enabled: shouldFetchListingPrices,
      retry: false,
      staleTime: 60_000,
    })),
  });

  const supermarketPrices = useMemo<SupermarketPriceRow[]>(() => {
    const currentPrices =
      (pricesRes?.data ?? []).length > 0
        ? (pricesRes?.data ?? [])
        : listingPriceQueries
            .map((q) => q.data?.data ?? null)
            .filter((v): v is CurrentPrice => v != null);
    const grouped = new Map<string, SupermarketPriceRow>();

    for (const p of currentPrices) {
      const price = parseNumber(p.price);
      if (price == null) continue;

      const listing = listingById.get(p.productListingId);
      const supermarketName =
        p.supermarketName?.trim() ||
        (listing ? supermarketNameById.get(listing.supermarketId) : null) ||
        'Unknown Supermarket';
      const key = supermarketName.toLowerCase();

      const row: SupermarketPriceRow = {
        key,
        listingId: p.productListingId,
        supermarketName,
        price,
        unitPrice: parseNumber(p.unitPrice),
        unitPriceUnit: p.unitPriceUnit,
        observedAt: p.observedAt ?? null,
        sourceUrl: listing?.sourceUrl ?? null,
      };

      const existing = grouped.get(key);
      if (!existing || row.price < existing.price) grouped.set(key, row);
    }

    return Array.from(grouped.values()).sort((a, b) => a.price - b.price);
  }, [pricesRes?.data, listingPriceQueries, listingById, supermarketNameById]);

  const cheapest = supermarketPrices[0] ?? null;
  const minSupermarketPrice = supermarketPrices.length
    ? Math.min(...supermarketPrices.map((row) => row.price))
    : null;
  const maxSupermarketPrice = supermarketPrices.length
    ? Math.max(...supermarketPrices.map((row) => row.price))
    : 1;
  const priceRangeLabel =
    minSupermarketPrice == null
      ? null
      : minSupermarketPrice === maxSupermarketPrice
        ? formatRM(minSupermarketPrice)
        : `${formatRM(minSupermarketPrice)} - ${formatRM(maxSupermarketPrice)}`;
  const latestObservedAt = useMemo(() => {
    let latestTimestamp = -Infinity;
    let latestValue: string | null = null;

    for (const row of supermarketPrices) {
      if (!row.observedAt) continue;
      const timestamp = new Date(row.observedAt).getTime();
      if (Number.isNaN(timestamp)) continue;
      if (timestamp > latestTimestamp) {
        latestTimestamp = timestamp;
        latestValue = row.observedAt;
      }
    }

    return latestValue;
  }, [supermarketPrices]);

  const nearbyStoresBySupermarketId = useMemo(() => {
    const map = new Map<string, NearbyStoreRow[]>();
    if (!userLocation) return map;

    const stores = storesRes?.data ?? [];
    for (const store of stores) {
      if (!store.supermarketId || store.lat == null || store.lon == null) continue;

      const distanceKm = calculateDistanceKm(
        userLocation.latitude,
        userLocation.longitude,
        store.lat,
        store.lon,
      );
      if (distanceKm > NEARBY_STORE_RADIUS_KM) continue;

      const next = map.get(store.supermarketId) ?? [];
      const supermarketName = supermarketNameById.get(store.supermarketId) ?? 'Supermarket';
      next.push({
        storeId: store.storeId,
        supermarketId: store.supermarketId,
        supermarketName,
        supermarketLogoUrl: getSupermarketLogoUrl(supermarketName),
        name: store.name,
        address: store.address,
        openingHours: store.openingHours,
        lat: store.lat,
        lon: store.lon,
        distanceKm,
      });
      map.set(store.supermarketId, next);
    }

    for (const rows of map.values()) {
      rows.sort((a, b) => a.distanceKm - b.distanceKm);
    }

    return map;
  }, [storesRes?.data, supermarketNameById, userLocation]);

  const nearbyStoresForSelectedStore = useMemo(() => {
    if (!selectedNearbyStore) return [];

    const stores = storesRes?.data ?? [];
    return stores
      .filter(
        (store) =>
          store.storeId !== selectedNearbyStore.storeId &&
          store.lat != null &&
          store.lon != null &&
          calculateDistanceKm(
            selectedNearbyStore.lat,
            selectedNearbyStore.lon,
            store.lat,
            store.lon,
          ) <= NEARBY_STORE_RADIUS_KM,
      )
      .map((store) => {
        const supermarketName = supermarketNameById.get(store.supermarketId) ?? 'Supermarket';
        return {
          storeId: store.storeId,
          supermarketId: store.supermarketId,
          supermarketName,
          supermarketLogoUrl: getSupermarketLogoUrl(supermarketName),
          name: store.name,
          address: store.address,
          openingHours: store.openingHours,
          lat: store.lat!,
          lon: store.lon!,
          distanceKm: calculateDistanceKm(
            selectedNearbyStore.lat,
            selectedNearbyStore.lon,
            store.lat!,
            store.lon!,
          ),
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 20);
  }, [selectedNearbyStore, storesRes?.data, supermarketNameById]);

  const historyStartDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 60);
    return d.toISOString().slice(0, 10);
  }, []);
  const historyEndDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const { data: historyRes, isLoading: historyLoading } = useDailyPriceHistory({
    productId: productId,
    startDate: historyStartDate,
    endDate: historyEndDate,
  });

  const historyPoints = useMemo<HistoryPoint[]>(() => {
    const rows = historyRes?.data ?? [];
    return rows
      .map((r) => {
        const price = parseNumber(r.price);
        if (price == null) return null;
        return { date: r.date, label: formatDateLabel(r.date), price };
      })
      .filter((v): v is HistoryPoint => v != null);
  }, [historyRes?.data]);

  const historyChartPoints = useMemo<HistoryPoint[]>(() => {
    if (historyPoints.length > 0) return historyPoints;
    if (!cheapest) return [];
    return [
      { date: historyStartDate, label: 'Earlier', price: cheapest.price },
      { date: historyEndDate, label: 'Now', price: cheapest.price },
    ];
  }, [historyPoints, cheapest, historyStartDate, historyEndDate]);

  const historyLow = historyChartPoints.length
    ? Math.min(...historyChartPoints.map((d) => d.price))
    : null;
  const historyHigh = historyChartPoints.length
    ? Math.max(...historyChartPoints.map((d) => d.price))
    : null;

  const forecasts = useMemo<PricePrediction[]>(() => {
    const predictionRows = predictionsRes?.data ?? [];
    const sorted = [...predictionRows].sort(
      (a, b) => new Date(b.predictedAt).getTime() - new Date(a.predictedAt).getTime(),
    );
    const byHorizon = new Map<number, PricePrediction>();
    for (const row of sorted) {
      if (!byHorizon.has(row.horizonDays)) byHorizon.set(row.horizonDays, row);
    }
    const rows = Array.from(byHorizon.values()).sort((a, b) => a.horizonDays - b.horizonDays);
    if (rows.length > 0) return rows;
    return latestPredictionRes?.data ? [latestPredictionRes.data] : [];
  }, [predictionsRes?.data, latestPredictionRes]);

  const predictionsLoading = predictionsLoadingRaw || latestPredictionLoading;

  const categories = categoriesRes?.data ?? [];
  const categoryName =
    categories.find((c) => c.categoryId === product?.categoryId)?.categoryName ?? null;
  const packSize = formatPackSize(product?.unitSize ?? null, product?.unitLabel ?? null);

  const listingFallbackErrorCount = listingPriceQueries.filter((q) => q.isError).length;
  const listingFallbackSuccessCount = listingPriceQueries.filter((q) => q.isSuccess).length;
  const listingFallbackLoadingCount = listingPriceQueries.filter((q) => q.isFetching).length;
  const isPriceFallbackLoading =
    shouldFetchListingPrices &&
    listingFallbackSuccessCount === 0 &&
    listingFallbackErrorCount === 0 &&
    listingFallbackLoadingCount > 0;
  const hasSupermarketDataFetchIssue =
    shouldFetchListingPrices && listingFallbackSuccessCount === 0 && listingFallbackErrorCount > 0;

  const isLoading = productLoading || listingsLoading || pricesLoading;
  const isAddingToCart = ensureCart.isPending || addCartItem.isPending;

  async function handleAddToCart() {
    if (!product) return;
    try {
      let cartId = myCart?.cartId;
      if (!cartId) {
        const ensuredCart = await ensureCart.mutateAsync();
        cartId = ensuredCart.cartId;
      }
      if (!cartId) throw new Error('Could not create cart. Please try again.');

      await addCartItem.mutateAsync({
        cartId,
        productId: product.productId,
        quantity: 1,
      });

      toast.success(`${product.name} added to cart`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add item to cart');
    }
  }

  if (!productId) return <ProductPageSkeleton />;
  if (isLoading) return <ProductPageSkeleton />;

  if (isProductError) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p className="text-slate-700">Could not load this product.</p>
          <p className="mt-1 text-sm text-slate-500">
            {productError instanceof Error ? productError.message : 'Unknown error'}
          </p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p className="text-slate-600">Product not found.</p>
          <Button asChild variant="link" className="mt-2 text-emerald-700">
            <Link href="/browse">Back to browse</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-6 lg:px-8">
        <Link
          href="/browse"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-800 hover:text-emerald-900"
        >
          <ArrowLeft className="size-4" />
          Back to browse
        </Link>

        <div className="mt-3 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_14px_38px_rgba(15,23,42,0.08)]">
          <section className="grid gap-0 border-b border-slate-200 xl:grid-cols-[minmax(240px,0.72fr)_minmax(0,1.28fr)]">
            <div className="flex items-center justify-center p-4 sm:p-4.5 xl:border-r xl:border-slate-200">
              <div className="flex min-h-[280px] w-full items-center justify-center rounded-2xl bg-white p-3.5">
                {product.imageUrl && !imageErrored ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-full max-h-[260px] w-full max-w-[260px] object-contain"
                    onError={() => setImageErrored(true)}
                  />
                ) : (
                  <div className="flex size-32 items-center justify-center rounded-2xl bg-emerald-100 text-[3rem] font-bold text-emerald-800/40">
                    {product.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                Supermarket Price Comparison
              </p>
              <h1 className="mt-2 font-display text-[1.6rem] font-bold leading-tight tracking-tight text-slate-950 sm:text-[1.82rem]">
                {product.name}
              </h1>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  Current Price Range
                </p>
                {priceRangeLabel ? (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-[1.85rem] font-extrabold leading-none text-emerald-900 sm:text-[2.05rem]">
                      {priceRangeLabel}
                    </p>
                    {latestObservedAt && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock3 className="size-3.5" />
                        Updated {formatDateTime(latestObservedAt)}
                      </span>
                    )}
                    <p className="w-full text-xs text-slate-500">
                      Across {supermarketPrices.length} supermarket
                      {supermarketPrices.length === 1 ? '' : 's'}
                    </p>
                  </div>
                ) : isPriceFallbackLoading ? (
                  <div className="mt-2 space-y-2">
                    <Skeleton className="h-11 w-44 rounded-xl" />
                    <Skeleton className="h-3 w-56 rounded" />
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    Current pricing is not available yet. Compare across stores once data updates.
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2">
                <Info className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                <p className="text-[11px] leading-relaxed text-amber-700">
                  <span className="font-semibold">Disclaimer:</span> Prices are sourced from online
                  data and may differ from in-store prices or be delayed. Please verify at the
                  store.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-900">Category:</span>{' '}
                  {categoryName ?? 'Uncategorized'}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">Size:</span> {packSize}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPriceAlertDialogOpen(true)}
                  className="h-12 rounded-2xl border border-emerald-900 px-6 text-base font-semibold text-emerald-900 transition-colors hover:bg-emerald-50"
                >
                  Set Price Alert
                </button>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isAddingToCart}
                  className="h-12 rounded-2xl bg-emerald-900 px-6 text-base font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-900/65"
                >
                  {isAddingToCart ? 'Adding...' : 'Add to cart'}
                </button>
              </div>
            </div>
          </section>

          <div className="grid gap-5 p-4 xl:grid-cols-3 xl:p-5">
            <SectionShell
              id="supermarket-prices"
              icon={<Store className="size-4" />}
              title="Prices Across Supermarkets"
            >
              {supermarketPrices.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="pb-1 text-xs text-slate-600">
                    {locationLoading
                      ? 'Checking your location for nearby stores...'
                      : locationDenied
                        ? `Turn on location to see nearby stores within ${NEARBY_STORE_RADIUS_KM} km.`
                        : userLocation
                          ? `Expand a supermarket to view stores within ${NEARBY_STORE_RADIUS_KM} km of you.`
                          : 'Nearby store details are currently unavailable.'}
                  </p>
                  {supermarketPrices.map((row, rowIndex) => {
                    const isCheapest = row.listingId === cheapest?.listingId;
                    const supermarketId = listingById.get(row.listingId)?.supermarketId ?? null;
                    const nearbyStores = supermarketId
                      ? (nearbyStoresBySupermarketId.get(supermarketId) ?? [])
                      : [];
                    const isExpanded = supermarketId
                      ? expandedSupermarkets.has(supermarketId)
                      : false;

                    const globalMin = minSupermarketPrice ?? 1;
                    const globalMax = maxSupermarketPrice ?? globalMin;
                    const BAR_MIN = 0.35;
                    const barFill =
                      globalMax > globalMin
                        ? BAR_MIN +
                          (1 - BAR_MIN) * ((row.price - globalMin) / (globalMax - globalMin))
                        : BAR_MIN;
                    const t = rowIndex / Math.max(supermarketPrices.length - 1, 1);
                    const barOpacity = 0.75 - t * 0.45;
                    const barColor = `rgba(5,150,105,${barOpacity.toFixed(2)})`;
                    return (
                      <div key={`${row.key}-${row.listingId}`} className="py-2">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (!supermarketId) return;
                            setExpandedSupermarkets((prev) => {
                              const next = new Set(prev);
                              if (next.has(supermarketId)) next.delete(supermarketId);
                              else next.add(supermarketId);
                              return next;
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click();
                          }}
                          className="flex w-full cursor-pointer items-center gap-3 text-left"
                        >
                          <div className="w-27.5 shrink-0">
                            <p className="text-[13px] font-semibold leading-tight text-slate-900 sm:text-sm">
                              {row.supermarketName}
                            </p>
                            {row.sourceUrl && (
                              <Link
                                href={row.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="mt-0.5 inline-flex text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                              >
                                View Listing
                              </Link>
                            )}
                          </div>

                          <div className="flex-1 h-2.5 rounded-full overflow-hidden bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.round(barFill * 100)}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <p
                              className={`text-[0.95rem] font-bold leading-none ${
                                isCheapest ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {formatRM(row.price)}
                            </p>
                            {isCheapest && (
                              <span className="inline-flex rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                Best
                              </span>
                            )}
                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                              {isExpanded ? (
                                <ChevronUp className="size-3.5" />
                              ) : (
                                <ChevronDown className="size-3.5" />
                              )}
                            </span>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <p className="text-[11px] font-semibold text-slate-500">
                              Nearby stores
                            </p>
                            {storesLoading ? (
                              <p className="text-xs text-slate-500">Loading nearby stores...</p>
                            ) : !userLocation ? (
                              <p className="text-xs text-slate-500">
                                {locationDenied
                                  ? 'Location permission is needed to list nearby stores.'
                                  : 'Waiting for your location...'}
                              </p>
                            ) : nearbyStores.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No {row.supermarketName} stores found within{' '}
                                {NEARBY_STORE_RADIUS_KM} km.
                              </p>
                            ) : (
                              nearbyStores.slice(0, 6).map((store) => (
                                <button
                                  key={store.storeId}
                                  type="button"
                                  onClick={() => setSelectedNearbyStore(store)}
                                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-slate-900">
                                        {store.name}
                                      </p>
                                      {store.address && (
                                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                          {store.address}
                                        </p>
                                      )}
                                    </div>
                                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-700">
                                      <MapPin className="size-3.5 text-emerald-700" />
                                      {formatDistanceKm(store.distanceKm)}
                                    </span>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : isPriceFallbackLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-20 rounded-xl" />
                  ))}
                </div>
              ) : hasSupermarketDataFetchIssue ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
                  Could not load supermarket prices. Please refresh the page.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                  No price records available yet for this product.
                </div>
              )}
            </SectionShell>

            <SectionShell icon={<CalendarDays className="size-4" />} title="Price History">
              {historyLoading ? (
                <Skeleton className="h-56 w-full rounded-xl" />
              ) : historyChartPoints.length > 0 ? (
                <div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center rounded-md bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                      Lowest: {historyLow != null ? formatRM(historyLow) : 'N/A'}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-red-50 px-3 py-1 font-semibold text-amber-900 ring-1 ring-red-200">
                      Highest: {historyHigh != null ? formatRM(historyHigh) : 'N/A'}
                    </span>
                  </div>

                  <div className="mt-3 h-56 rounded-xl border border-slate-200 bg-white p-2.5">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={historyChartPoints}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                          width={58}
                          tickFormatter={(value: number) => `RM${value.toFixed(0)}`}
                        />
                        <Tooltip
                          formatter={(value) => formatRM(Number(value ?? 0))}
                          labelFormatter={(label) => `Date: ${String(label ?? '')}`}
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #d1d5db',
                            backgroundColor: '#ffffff',
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="price"
                          stroke="#0d6668"
                          strokeWidth={2.5}
                          dot={{ r: 2.5, stroke: '#0d6668', strokeWidth: 2, fill: '#ffffff' }}
                          activeDot={{ r: 4.5, fill: '#84cc16' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                  No price history available yet for this product.
                </div>
              )}
            </SectionShell>

            <SectionShell icon={<TrendingUp className="size-4" />} title="Price Forecast">
              {predictionsLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 rounded-xl" />
                  ))}
                </div>
              ) : forecasts.length > 0 ? (
                <div className="space-y-2">
                  {forecasts.map((f) => {
                    const pctChange = parseNumber(f.pctChange);
                    return (
                      <div
                        key={f.pricePredictionId}
                        className="flex items-center gap-3 rounded-2xl px-4 py-3"
                      >
                        <div className="inline-flex items-center gap-2">
                          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-slate-700">
                            {f.horizonDays}-Day Forecast
                          </p>
                          <TrendChip pctChange={pctChange} />
                        </div>
                      </div>
                    );
                  })}
                  <p className="px-4 pt-1 text-xs text-slate-500">
                    This forecast is for reference only and actual prices may vary.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                  No forecast available yet for this product.
                </div>
              )}
            </SectionShell>
          </div>
        </div>
      </div>
      <Dialog
        open={selectedNearbyStore != null}
        onOpenChange={(open) => {
          if (!open) setSelectedNearbyStore(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-4xl overflow-hidden p-0 sm:max-w-4xl">
          {selectedNearbyStore ? (
            <>
              <DialogHeader className="gap-1 border-b border-slate-200 px-5 pt-5 pb-3">
                <DialogTitle className="pr-8 text-lg text-slate-900">
                  {selectedNearbyStore.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600">
                  {selectedNearbyStore.supermarketName}
                </DialogDescription>
              </DialogHeader>

              <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 py-4">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <DynamicStoreDetailMap
                    selectedStore={{
                      storeId: selectedNearbyStore.storeId,
                      name: selectedNearbyStore.name,
                      address: selectedNearbyStore.address,
                      supermarketName: selectedNearbyStore.supermarketName,
                      supermarketLogoUrl: selectedNearbyStore.supermarketLogoUrl,
                      lat: selectedNearbyStore.lat,
                      lon: selectedNearbyStore.lon,
                    }}
                    nearbyStores={nearbyStoresForSelectedStore}
                    userLocation={userLocation}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Distance
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatDistanceKm(selectedNearbyStore.distanceKm)} from you
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Nearby Stores On Map
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {nearbyStoresForSelectedStore.length} within {NEARBY_STORE_RADIUS_KM} km
                    </p>
                  </div>
                </div>

                {selectedNearbyStore.address ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      Address
                    </p>
                    <p className="mt-1 text-sm text-slate-800">{selectedNearbyStore.address}</p>
                  </div>
                ) : null}

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Opening Hours
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {selectedNearbyStore.openingHours?.trim() || 'Hours unavailable'}
                  </p>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      <PriceAlertDialog
        key={`product-alert-${isPriceAlertDialogOpen ? 'open' : 'closed'}`}
        open={isPriceAlertDialogOpen}
        onOpenChange={setPriceAlertDialogOpen}
        productId={product.productId}
      />
    </div>
  );
}
