'use client';

import { useState, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { MapPin, List, Map as MapIcon, ChevronRight, Clock, Navigation } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useStores } from '@/hooks/use-retailers';
import { useSupermarkets } from '@/hooks/use-retailers';

const StoreMap = dynamic(() => import('@/components/consumer/store-map').then((m) => m.StoreMap), {
  ssr: false,
  loading: () => <Skeleton className="h-100 w-full rounded-lg" />,
});

export default function StoresPage() {
  const [supermarketId, setSupermarketId] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [view, setView] = useState<'map' | 'list'>('map');

  const { data: supermarketsData } = useSupermarkets({ limit: 100 });
  const { data: storesData, isLoading } = useStores({
    limit: 200,
    supermarketId: supermarketId || undefined,
  });

  const supermarkets = supermarketsData?.data ?? [];
  const stores = storesData?.data ?? [];

  const supermarketNames = useMemo(() => {
    const map = new Map<string, string>();
    supermarkets.forEach((s) => map.set(s.supermarketId, s.name));
    return map;
  }, [supermarkets]);

  const handleMarkerClick = useCallback((storeId: string) => {
    setSelectedStoreId(storeId);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Store Locator</h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">Find stores near you</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === 'map' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('map')}
          >
            <MapIcon className="size-4 mr-1" />
            Map
          </Button>
          <Button
            variant={view === 'list' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('list')}
          >
            <List className="size-4 mr-1" />
            List
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={supermarketId} onValueChange={setSupermarketId}>
          <SelectTrigger className="w-55">
            <SelectValue placeholder="All Supermarkets" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Supermarkets</SelectItem>
            {supermarkets.map((s) => (
              <SelectItem key={s.supermarketId} value={s.supermarketId}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {stores.length} store{stores.length !== 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <Skeleton className="h-100 w-full rounded-lg" />
      ) : view === 'map' ? (
        <div className="space-y-4">
          <StoreMap
            stores={stores}
            selectedStoreId={selectedStoreId}
            onMarkerClick={handleMarkerClick}
          />

          {/* Selected store detail */}
          {selectedStoreId &&
            (() => {
              const store = stores.find((s) => s.storeId === selectedStoreId);
              if (!store) return null;
              return (
                <Card className="border-primary/30 rounded-2xl shadow-sm">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{store.name}</h3>
                          <Badge variant="outline" className="text-[10px]">
                            {supermarketNames.get(store.supermarketId) ?? 'Unknown'}
                          </Badge>
                        </div>
                        {store.address && (
                          <p className="text-sm text-muted-foreground mt-1">{store.address}</p>
                        )}
                        {store.openingHours && (
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Clock className="size-3" />
                            {store.openingHours}
                          </p>
                        )}
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/stores/${store.storeId}`}>
                          View
                          <ChevronRight className="size-3 ml-1" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
        </div>
      ) : (
        /* List view */
        <div className="space-y-2">
          {stores.length === 0 ? (
            <div className="text-center py-20">
              <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
                <MapPin className="size-7 text-muted-foreground/60" />
              </div>
              <p className="mt-4 font-medium text-foreground">No stores found</p>
              <p className="mt-1 text-sm text-muted-foreground">Try changing your filter.</p>
            </div>
          ) : (
            stores.map((store) => (
              <Link key={store.storeId} href={`/stores/${store.storeId}`}>
                <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer rounded-xl">
                  <CardContent className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-medium truncate">{store.name}</h3>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {supermarketNames.get(store.supermarketId) ?? 'Unknown'}
                        </Badge>
                      </div>
                      {store.address && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {store.address}
                        </p>
                      )}
                      {store.openingHours && (
                        <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                          <Clock className="size-3" />
                          {store.openingHours}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {store.lat != null && store.lon != null && (
                        <Navigation className="size-3.5 text-muted-foreground" />
                      )}
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
