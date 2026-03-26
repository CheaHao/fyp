'use client';

import { use, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, MapPin, Clock, Globe, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useStore } from '@/hooks/use-retailers';
import { useSupermarkets } from '@/hooks/use-retailers';
import type { Store as StoreType } from '@/types';

const StoreMap = dynamic(() => import('@/components/consumer/store-map').then((m) => m.StoreMap), {
  ssr: false,
  loading: () => <Skeleton className="h-62.5 w-full rounded-lg" />,
});

export default function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: storeData, isLoading } = useStore(id);
  const { data: supermarketsData } = useSupermarkets({ limit: 100 });

  const store: StoreType | null = (storeData as any)?.data ?? storeData ?? null;
  const supermarkets = supermarketsData?.data ?? [];

  const supermarketName = useMemo(() => {
    if (!store) return null;
    return supermarkets.find((s) => s.supermarketId === store.supermarketId)?.name ?? null;
  }, [store, supermarkets]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-62.5 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="text-center py-16">
        <MapPin className="mx-auto size-10 text-muted-foreground/50" />
        <p className="mt-3 text-sm text-muted-foreground">Store not found.</p>
        <Link
          href="/stores"
          className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' mt-4'}
        >
          Back to Stores
        </Link>
      </div>
    );
  }

  const hasCoords = store.lat != null && store.lon != null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 mt-0.5"
          render={<Link href="/stores" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{store.name}</h1>
            {supermarketName && <Badge variant="secondary">{supermarketName}</Badge>}
          </div>
          {store.address && (
            <p className="text-muted-foreground text-sm mt-1 flex items-center gap-1">
              <MapPin className="size-3.5" />
              {store.address}
            </p>
          )}
        </div>
      </div>

      {/* Map */}
      {hasCoords && (
        <StoreMap
          stores={[store]}
          selectedStoreId={store.storeId}
          center={[store.lat!, store.lon!]}
          zoom={15}
          className="h-62.5 w-full rounded-lg"
        />
      )}

      {/* Details */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Store Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {store.openingHours && (
            <div className="flex items-start gap-2">
              <Clock className="size-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">Opening Hours</p>
                <p className="text-sm text-muted-foreground">{store.openingHours}</p>
              </div>
            </div>
          )}

          {store.address && (
            <div className="flex items-start gap-2">
              <MapPin className="size-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">Address</p>
                <p className="text-sm text-muted-foreground">{store.address}</p>
              </div>
            </div>
          )}

          {hasCoords && (
            <div className="flex items-start gap-2">
              <Globe className="size-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm font-medium">Coordinates</p>
                <p className="text-sm text-muted-foreground">
                  {store.lat!.toFixed(6)}, {store.lon!.toFixed(6)}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2">
            <Calendar className="size-4 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm font-medium">Added</p>
              <p className="text-sm text-muted-foreground">
                {new Date(store.createdAt).toLocaleDateString('en-MY')}
              </p>
            </div>
          </div>

          {hasCoords && (
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lon}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              Get Directions
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
