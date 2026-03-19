'use client';

import { useMemo } from 'react';
import { Rocket, Database, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useIngestionAdapters, useTriggerIngestion, useTriggerSeed } from '@/hooks/use-ingestion';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useTriggerForecast } from '@/hooks/use-pricing';
import type { IngestionAdapter } from '@/types';

import { useState } from 'react';

export default function IngestionPage() {
  const [selectedSupermarket, setSelectedSupermarket] = useState('');

  const { data: adaptersRes, isLoading: loadingAdapters } = useIngestionAdapters();
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const supermarkets = supermarketsRes?.data ?? [];
  const adapters = adaptersRes?.adapters ?? [];

  const triggerIngestion = useTriggerIngestion();
  const triggerSeed = useTriggerSeed();
  const triggerForecast = useTriggerForecast();

  async function handleIngest() {
    try {
      await triggerIngestion.mutateAsync(selectedSupermarket || undefined);
      toast.success('Ingestion triggered');
    } catch {
      toast.error('Failed to trigger ingestion');
    }
  }

  async function handleSeed() {
    try {
      await triggerSeed.mutateAsync(selectedSupermarket || undefined);
      toast.success('Product seed triggered');
    } catch {
      toast.error('Failed to trigger seed');
    }
  }

  async function handleForecast() {
    try {
      const result = await triggerForecast.mutateAsync(undefined);
      toast.success(`Full forecast triggered (Job: ${result.jobId})`);
    } catch {
      toast.error('Failed to trigger forecast');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ingestion & Forecast"
        description="Trigger data ingestion pipelines and forecast jobs"
      />

      {/* Supermarket selector */}
      <div className="flex items-center gap-3">
        <Select
          value={selectedSupermarket}
          onValueChange={(v) => setSelectedSupermarket(v === 'all' ? '' : (v ?? ''))}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder="All Supermarkets" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Supermarkets</SelectItem>
            {supermarkets.map((s) => (
              <SelectItem key={s.supermarketId} value={s.supermarketId}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="size-4" />
              Scrape Prices
            </CardTitle>
            <CardDescription>Trigger price ingestion from supermarket websites</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleIngest} disabled={triggerIngestion.isPending} className="w-full">
              <Rocket className="mr-2 size-4" />
              {triggerIngestion.isPending
                ? 'Triggering…'
                : selectedSupermarket
                  ? 'Ingest Selected'
                  : 'Ingest All'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="size-4" />
              Seed Products
            </CardTitle>
            <CardDescription>Discover and seed new products from scraped data</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={handleSeed}
              disabled={triggerSeed.isPending}
              className="w-full"
            >
              {triggerSeed.isPending
                ? 'Triggering…'
                : selectedSupermarket
                  ? 'Seed Selected'
                  : 'Seed All'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Rocket className="size-4" />
              Run Forecast
            </CardTitle>
            <CardDescription>Trigger price prediction model for all products</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={handleForecast}
              disabled={triggerForecast.isPending}
              className="w-full"
            >
              {triggerForecast.isPending ? 'Triggering…' : 'Trigger Full Forecast'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Adapters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ingestion Adapters</CardTitle>
          <CardDescription>Registered scraping adapters for each supermarket</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingAdapters ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : adapters.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {adapters.map((a: IngestionAdapter, i: number) => (
                <div key={i} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {a.supermarketId
                        ? (supermarkets.find((s) => s.supermarketId === a.supermarketId)?.name ??
                          a.supermarketId)
                        : 'All supermarkets'}
                    </p>
                  </div>
                  <Badge variant="outline">{a.name}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No adapters registered.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
