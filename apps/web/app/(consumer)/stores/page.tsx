'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ChevronRight, Clock, List, Map as MapIcon, MapPin, Navigation } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { formatNumber } from '@/lib/utils';

const StoreMap = dynamic(() => import('@/components/consumer/store-map').then((mod) => mod.StoreMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[34rem] w-full rounded-[1.75rem]" />,
});

export default function StoresPage() {
  const [supermarketId, setSupermarketId] = useState('all');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [view, setView] = useState<'map' | 'list'>('map');

  const { data: supermarketsData } = useSupermarkets({ limit: 100 });
  const { data: storesData, isLoading } = useStores({
    limit: 200,
    supermarketId: supermarketId === 'all' ? undefined : supermarketId,
  });

  const supermarkets = supermarketsData?.data ?? [];
  const stores = storesData?.data ?? [];
  const mappedStores = stores.filter((store) => store.lat != null && store.lon != null).length;

  const supermarketNames = new Map(
    supermarkets.map((supermarket) => [supermarket.supermarketId, supermarket.name]),
  );

  const selectedStore = stores.find((store) => store.storeId === selectedStoreId);

  const handleMarkerClick = useCallback((storeId: string) => {
    setSelectedStoreId(storeId);
  }, []);

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Store map"
        title="Explore your retail network visually"
        description="The store experience now feels more map-first and polished, while still letting you switch to a cleaner list when you want quick scanning."
        actions={
          <div className="flex items-center gap-2">
            <Button variant={view === 'map' ? 'default' : 'outline'} size="lg" onClick={() => setView('map')}>
              <MapIcon className="size-4" />
              Map
            </Button>
            <Button variant={view === 'list' ? 'default' : 'outline'} size="lg" onClick={() => setView('list')}>
              <List className="size-4" />
              List
            </Button>
          </div>
        }
        stats={[
          {
            label: 'Stores',
            value: formatNumber(stores.length),
            hint: 'Locations returned for the current supermarket filter.',
            icon: MapPin,
            tone: 'primary',
          },
          {
            label: 'Chains',
            value: formatNumber(supermarkets.length),
            hint: 'Retail groups currently available in the selector.',
            icon: Navigation,
            tone: 'sky',
          },
          {
            label: 'Mapped stores',
            value: formatNumber(mappedStores),
            hint: 'Locations ready to render directly on the map.',
            icon: MapIcon,
            tone: 'mint',
          },
        ]}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl text-sm leading-6 text-muted-foreground">
            Filter by supermarket to focus on one chain or keep everything visible for a broader
            location sweep.
          </div>
          <Select value={supermarketId} onValueChange={setSupermarketId}>
            <SelectTrigger className="w-full rounded-[1.2rem] border-white/70 bg-white/88 shadow-sm sm:w-72">
              <SelectValue placeholder="All supermarkets" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All supermarkets</SelectItem>
              {supermarkets.map((supermarket) => (
                <SelectItem key={supermarket.supermarketId} value={supermarket.supermarketId}>
                  {supermarket.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title={view === 'map' ? 'Map view' : 'Store list'}
        description={
          view === 'map'
            ? 'Browse geographic coverage and tap a marker to inspect the selected store.'
            : 'Scan locations in a more compact list format.'
        }
      >
        {isLoading ? (
          <Skeleton className="h-[34rem] w-full rounded-[1.75rem]" />
        ) : view === 'map' ? (
          <div className="space-y-4">
            <StoreMap
              stores={stores}
              selectedStoreId={selectedStoreId}
              onMarkerClick={handleMarkerClick}
            />

            {selectedStore ? (
              <Card className="rounded-[1.5rem] border-primary/20 bg-primary/6 shadow-sm">
                <CardContent className="py-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{selectedStore.name}</h3>
                        <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                          {supermarketNames.get(selectedStore.supermarketId) ?? 'Unknown'}
                        </Badge>
                      </div>
                      {selectedStore.address ? (
                        <p className="text-sm leading-6 text-muted-foreground">
                          {selectedStore.address}
                        </p>
                      ) : null}
                      {selectedStore.openingHours ? (
                        <p className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="size-3.5" />
                          {selectedStore.openingHours}
                        </p>
                      ) : null}
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/stores/${selectedStore.storeId}`}>
                        View store
                        <ChevronRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : stores.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <MapPin className="size-7 text-muted-foreground/70" />
            </div>
            <p className="mt-5 text-lg font-semibold">No stores found</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Try a different supermarket filter or switch back to the full network.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {stores.map((store) => (
              <Link key={store.storeId} href={`/stores/${store.storeId}`}>
                <Card className="rounded-[1.5rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6">
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold">{store.name}</h3>
                          <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                            {supermarketNames.get(store.supermarketId) ?? 'Unknown'}
                          </Badge>
                        </div>
                        {store.address ? (
                          <p className="text-sm leading-6 text-muted-foreground">{store.address}</p>
                        ) : null}
                        {store.openingHours ? (
                          <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Clock className="size-3.5" />
                            {store.openingHours}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {store.lat != null && store.lon != null ? (
                          <Navigation className="size-4 text-muted-foreground" />
                        ) : null}
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </ConsumerSection>
    </div>
  );
}
