'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Info, List, Loader2, MapPin, Map as MapIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAidEligibleSupermarkets, useAidProgram } from '@/hooks/use-aid';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { calculateDistanceKm, formatDistanceKm } from '@/lib/utils';

const DynamicSupermarketMap = dynamic(
  () => import('@/components/aid/supermarket-map').then((module) => module.SupermarketMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[430px] rounded-2xl" />,
  },
);

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

type EligibleStore = {
  storeId: string;
  supermarketId: string;
  supermarketName: string;
  name: string;
  address: string | null;
  lat: number | null;
  lon: number | null;
  distanceKm: number | null;
};

export default function AidSupermarketsPage() {
  const params = useParams<{ id: string | string[] }>();
  const programId = Array.isArray(params?.id) ? params.id[0] : params?.id ?? '';
  const geolocationSupported = typeof navigator !== 'undefined' && !!navigator.geolocation;
  const [showMap, setShowMap] = useState(true);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(!geolocationSupported);
  const [locationLoading, setLocationLoading] = useState(geolocationSupported);

  const { data: program } = useAidProgram(programId);
  const { data: eligibleData, isLoading: eligibilityLoading } = useAidEligibleSupermarkets(programId);
  const { data: storesData, isLoading: storesLoading } = useStores({ page: 1, limit: 1000 });
  const { data: supermarketsData } = useSupermarkets({ page: 1, limit: 200 });

  useEffect(() => {
    if (!geolocationSupported) return;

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
  }, [geolocationSupported]);

  const supermarketNameById = useMemo(() => {
    return new Map((supermarketsData?.data ?? []).map((item) => [item.supermarketId, item.name]));
  }, [supermarketsData?.data]);

  const eligibleSupermarketIds = useMemo(() => {
    return new Set(
      (eligibleData ?? []).filter((item) => item.eligible).map((item) => item.supermarketId),
    );
  }, [eligibleData]);

  const eligibleStores = useMemo<EligibleStore[]>(() => {
    const stores = storesData?.data ?? [];
    return stores
      .filter((store) => eligibleSupermarketIds.has(store.supermarketId))
      .map((store) => {
        const distanceKm =
          userLocation && store.lat != null && store.lon != null
            ? calculateDistanceKm(userLocation, { latitude: store.lat, longitude: store.lon })
            : null;
        return {
          storeId: store.storeId,
          supermarketId: store.supermarketId,
          supermarketName: supermarketNameById.get(store.supermarketId) ?? 'Supermarket',
          name: store.name,
          address: store.address,
          lat: store.lat,
          lon: store.lon,
          distanceKm,
        };
      })
      .sort((a, b) => {
        if (a.distanceKm != null && b.distanceKm != null && a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm != null && b.distanceKm == null) return -1;
        if (a.distanceKm == null && b.distanceKm != null) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [eligibleSupermarketIds, storesData?.data, supermarketNameById, userLocation]);

  const groupedStores = useMemo(() => {
    const grouped = new Map<string, EligibleStore[]>();
    for (const store of eligibleStores) {
      const items = grouped.get(store.supermarketId) ?? [];
      items.push(store);
      grouped.set(store.supermarketId, items);
    }
    return Array.from(grouped.entries())
      .map(([supermarketId, stores]) => ({
        supermarketId,
        supermarketName: stores[0]?.supermarketName ?? 'Supermarket',
        stores,
      }))
      .sort((a, b) => a.supermarketName.localeCompare(b.supermarketName));
  }, [eligibleStores]);

  const mapStores = eligibleStores
    .filter((store) => store.lat != null && store.lon != null)
    .map((store) => ({
      storeId: store.storeId,
      name: store.name,
      address: store.address,
      supermarketName: store.supermarketName,
      lat: store.lat!,
      lon: store.lon!,
    }));

  if (eligibilityLoading || storesLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-52 rounded" />
        <Skeleton className="mt-3 h-14 rounded-2xl" />
        <Skeleton className="mt-4 h-[430px] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        <Link
          href={`/aid/${programId}`}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-800 hover:text-emerald-900"
        >
          <ArrowLeft className="size-4" />
          Back to program
        </Link>

        <div className="mt-3 overflow-hidden rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(15,23,42,0.08)] sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-emerald-700">
            Eligible supermarkets
          </p>
          <h1 className="mt-2 font-display text-[1.7rem] font-semibold leading-tight tracking-tight text-slate-950">
            {program?.name ?? 'Aid program'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            View participating stores on the map or switch to list mode.
          </p>

          <div className="mt-4 inline-flex rounded-xl border border-slate-300 p-1">
            <button
              type="button"
              onClick={() => setShowMap(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                showMap ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <MapIcon className="size-4" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setShowMap(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                !showMap ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <List className="size-4" />
              List
            </button>
          </div>

          {locationLoading ? (
            <div className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="size-3.5 animate-spin" />
              Checking your location for distance sorting...
            </div>
          ) : locationDenied ? (
            <p className="mt-3 text-xs text-slate-500">
              Location is unavailable. Distances may not be shown.
            </p>
          ) : null}

          {matchesSara(program?.name) || matchesSara(program?.description) ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
              <Info className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
              <p className="text-[11px] leading-relaxed text-amber-700">
                <span className="font-semibold">Disclaimer:</span> This is only part of the list.
                For the full list of participating supermarkets, please visit the MySara official
                website.
              </p>
            </div>
          ) : null}
        </div>

        {eligibleStores.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
            <p className="text-base font-semibold text-slate-900">No eligible stores found</p>
            <p className="mt-1 text-sm text-slate-600">
              No store records are currently linked to this aid program&apos;s supermarkets.
            </p>
          </div>
        ) : showMap ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_8px_20px_rgba(15,23,42,0.05)]">
            <DynamicSupermarketMap stores={mapStores} userLocation={userLocation} />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {groupedStores.map((group) => (
              <section
                key={group.supermarketId}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-[0_8px_20px_rgba(15,23,42,0.05)]"
              >
                <div className="mb-3">
                  <h2 className="text-[1.03rem] font-semibold text-slate-900">{group.supermarketName}</h2>
                  <p className="text-xs text-slate-500">
                    {group.stores.length} participating store{group.stores.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="space-y-2">
                  {group.stores.map((store) => (
                    <div
                      key={store.storeId}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                          {store.address ? (
                            <p className="mt-1 text-xs text-slate-600">{store.address}</p>
                          ) : null}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-300">
                          <MapPin className="size-3.5 text-emerald-700" />
                          {store.distanceKm != null ? formatDistanceKm(store.distanceKm) : 'N/A'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
