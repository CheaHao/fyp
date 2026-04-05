'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, List, Loader2, Map as MapIcon, Store as StoreIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketLogoUrl } from '@/lib/supermarket-branding';
import { calculateDistanceKm, cn, formatDistanceKm } from '@/lib/utils';
import type { Store } from '@/types';

const DynamicStoreLocatorMap = dynamic(
  () => import('@/components/consumer/store-locator-map').then((module) => module.StoreLocatorMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[78vh] min-h-[640px] rounded-3xl" />,
  },
);

type StoreWithDetails = Store & {
  distanceKm: number | null;
  supermarketName: string;
  supermarketLogoUrl: string | null;
};

type StoreSection = {
  supermarketId: string;
  supermarketName: string;
  supermarketLogoUrl: string | null;
  data: StoreWithDetails[];
};

type RenderSection = StoreSection & {
  totalStores: number;
  isExpanded: boolean;
};

export default function StoreLocatorPage() {
  const [showMap, setShowMap] = useState(true);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [expandedSections, setExpandedSections] = useState(() => new Set<string>());
  const [distanceLimitText, setDistanceLimitText] = useState('');

  const { data: storesData, isLoading } = useStores({ page: 1, limit: 1000 });
  const { data: supermarketsData } = useSupermarkets({ page: 1, limit: 200 });

  const stores = useMemo(() => storesData?.data ?? [], [storesData?.data]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    let active = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return;
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      () => {},
      {
        enableHighAccuracy: false,
        timeout: 12_000,
        maximumAge: 300_000,
      },
    );

    return () => {
      active = false;
    };
  }, []);

  const supermarketsById = useMemo(() => {
    const supermarkets = supermarketsData?.data ?? [];
    return new Map(supermarkets.map((supermarket) => [supermarket.supermarketId, supermarket]));
  }, [supermarketsData?.data]);

  const toggleSection = useCallback((sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  }, []);

  const storesBySupermarket = useMemo<StoreSection[]>(() => {
    const grouped = new Map<string, StoreWithDetails[]>();

    for (const store of stores) {
      const supermarketName =
        supermarketsById.get(store.supermarketId)?.name?.trim() || 'Supermarket';
      const supermarketLogoUrl = getSupermarketLogoUrl(supermarketName);
      const distanceKm =
        userLocation && store.lat != null && store.lon != null
          ? calculateDistanceKm(userLocation, {
              latitude: store.lat,
              longitude: store.lon,
            })
          : null;

      const entry = grouped.get(store.supermarketId) ?? [];
      entry.push({
        ...store,
        distanceKm,
        supermarketName,
        supermarketLogoUrl,
      });
      grouped.set(store.supermarketId, entry);
    }

    return Array.from(grouped.entries())
      .map(([supermarketId, sectionStores]) => {
        const firstStore = sectionStores[0];
        const sortedStores = [...sectionStores].sort((a, b) => {
          if (a.distanceKm != null && b.distanceKm != null && a.distanceKm !== b.distanceKm) {
            return a.distanceKm - b.distanceKm;
          }
          if (a.distanceKm != null && b.distanceKm == null) return -1;
          if (a.distanceKm == null && b.distanceKm != null) return 1;
          return a.name.localeCompare(b.name);
        });

        return {
          supermarketId,
          supermarketName: firstStore?.supermarketName ?? 'Supermarket',
          supermarketLogoUrl: firstStore?.supermarketLogoUrl ?? null,
          data: sortedStores,
        };
      })
      .sort((a, b) => a.supermarketName.localeCompare(b.supermarketName));
  }, [stores, supermarketsById, userLocation]);

  const distanceFilter = useMemo<number | null>(() => {
    const trimmed = distanceLimitText.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [distanceLimitText]);

  const filteredSections = useMemo<StoreSection[]>(() => {
    if (distanceFilter == null) return storesBySupermarket;

    return storesBySupermarket
      .map((section) => ({
        ...section,
        data: section.data.filter(
          (store) => store.distanceKm != null && store.distanceKm <= distanceFilter,
        ),
      }))
      .filter((section) => section.data.length > 0);
  }, [storesBySupermarket, distanceFilter]);

  const sectionsForList = useMemo<RenderSection[]>(
    () =>
      filteredSections.map((section) => {
        const isExpanded = expandedSections.has(section.supermarketId);
        return {
          ...section,
          data: isExpanded ? section.data : [],
          totalStores: section.data.length,
          isExpanded,
        };
      }),
    [expandedSections, filteredSections],
  );

  const mapStores = useMemo(
    () =>
      stores
        .filter((store) => store.lat != null && store.lon != null)
        .map((store) => ({
          storeId: store.storeId,
          name: store.name,
          address: store.address,
          supermarketName: supermarketsById.get(store.supermarketId)?.name?.trim() || 'Supermarket',
          supermarketLogoUrl: getSupermarketLogoUrl(
            supermarketsById.get(store.supermarketId)?.name?.trim() || 'Supermarket',
          ),
          lat: store.lat!,
          lon: store.lon!,
        })),
    [stores, supermarketsById],
  );

  const emptyMessage =
    distanceFilter != null
      ? 'No stores found within the selected distance.'
      : 'No stores available.';

  const visibleStoreCount = useMemo(
    () => filteredSections.reduce((total, section) => total + section.data.length, 0),
    [filteredSections],
  );

  return (
    <div className="mx-auto min-h-[calc(100vh-160px)] w-full max-w-6xl px-4 py-6 sm:px-6">
      <h1 className="sr-only">Store Locator</h1>

      <div className="inline-flex rounded-2xl border border-emerald-200 bg-white p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
        <button
          type="button"
          onClick={() => setShowMap(true)}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            showMap ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100',
          )}
        >
          <MapIcon className="size-4" />
          Map
        </button>
        <button
          type="button"
          onClick={() => setShowMap(false)}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
            !showMap ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100',
          )}
        >
          <List className="size-4" />
          List
        </button>
      </div>

      {showMap ? (
        <div className="relative z-0 mt-4 h-[78vh] min-h-[640px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_14px_32px_rgba(15,23,42,0.1)]">
          <DynamicStoreLocatorMap stores={mapStores} userLocation={userLocation} />
        </div>
      ) : isLoading ? (
        <div className="mt-6 flex min-h-[340px] items-center justify-center rounded-3xl border border-slate-200 bg-white">
          <Loader2 className="size-6 animate-spin text-emerald-700" />
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-3xl border border-emerald-100 bg-[linear-gradient(145deg,#ffffff_0%,#f7fdf9_100%)] px-5 py-4 shadow-[0_14px_30px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-700">
                  Store overview
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {visibleStoreCount} store{visibleStoreCount === 1 ? '' : 's'} across{' '}
                  {filteredSections.length} supermarket{filteredSections.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="w-full sm:w-[320px]">
                <label htmlFor="distance-km" className="text-xs font-medium text-slate-600">
                  Distance filter (km)
                </label>
                <input
                  id="distance-km"
                  value={distanceLimitText}
                  onChange={(event) => setDistanceLimitText(event.target.value)}
                  placeholder="Enter km, empty = all stores"
                  inputMode="numeric"
                  className="mt-1.5 w-full rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
                />
              </div>
            </div>
          </div>

          {sectionsForList.length === 0 ? (
            <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-slate-200 bg-white px-4 text-center text-sm text-slate-500">
              {emptyMessage}
            </div>
          ) : (
            <div className="space-y-3">
              {sectionsForList.map((section) => (
                <section
                  key={section.supermarketId}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.09)]"
                >
                  <button
                    type="button"
                    onClick={() => toggleSection(section.supermarketId)}
                    className="flex w-full items-center gap-4 bg-[linear-gradient(145deg,#ffffff_0%,#f4f7f7_100%)] px-4 py-4 text-left"
                  >
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-[0_4px_10px_rgba(15,23,42,0.08)]">
                      {section.supermarketLogoUrl ? (
                        <Image
                          src={section.supermarketLogoUrl}
                          alt={`${section.supermarketName} logo`}
                          width={56}
                          height={56}
                          className="size-full rounded-2xl object-cover"
                        />
                      ) : (
                        <StoreIcon className="size-5 text-emerald-700" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[1.05rem] font-semibold text-slate-900">
                        {section.supermarketName}
                      </p>
                      <div className="mt-1 inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        {section.totalStores} {section.totalStores === 1 ? 'store' : 'stores'}
                      </div>
                    </div>
                    <ChevronDown
                      className={cn(
                        'size-5 shrink-0 text-slate-500 transition-transform',
                        section.isExpanded && 'rotate-180',
                      )}
                    />
                  </button>

                  {section.isExpanded ? (
                    <div className="grid gap-2.5 border-t border-slate-200 bg-white px-4 py-4 md:grid-cols-2">
                      {section.data.map((store) => (
                        <article
                          key={store.storeId}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                            <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                              {store.distanceKm != null
                                ? formatDistanceKm(store.distanceKm)
                                : 'Distance unavailable'}
                            </span>
                          </div>
                          {store.address ? (
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                              {store.address}
                            </p>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
