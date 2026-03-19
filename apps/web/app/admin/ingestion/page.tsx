'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Rocket, Database, RefreshCw, Loader2, ExternalLink } from 'lucide-react';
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

export default function IngestionPage() {
  const [ingestSupermarket, setIngestSupermarket] = useState('');
  const [seedSupermarket, setSeedSupermarket] = useState('');
  const [runningJobs, setRunningJobs] = useState<Record<string, string>>({});

  const { data: adaptersRes, isLoading: loadingAdapters } = useIngestionAdapters();
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const supermarkets = supermarketsRes?.data ?? [];
  const adapters = adaptersRes?.adapters ?? [];

  const triggerIngestion = useTriggerIngestion();
  const triggerSeed = useTriggerSeed();
  const triggerForecast = useTriggerForecast();

  async function handleIngest() {
    try {
      const result = await triggerIngestion.mutateAsync(ingestSupermarket || undefined);
      setRunningJobs((prev) => ({ ...prev, ingest: result.jobId }));
      toast.success('Ingestion triggered');
    } catch {
      toast.error('Failed to trigger ingestion');
    }
  }

  async function handleSeed() {
    try {
      await triggerSeed.mutateAsync(seedSupermarket || undefined);
      setRunningJobs((prev) => ({ ...prev, seed: 'running' }));
      toast.success('Product seed triggered');
    } catch {
      toast.error('Failed to trigger seed');
    }
  }

  async function handleForecast() {
    try {
      const result = await triggerForecast.mutateAsync(undefined);
      setRunningJobs((prev) => ({ ...prev, forecast: result.jobId }));
      toast.success(`Full forecast triggered (Job: ${result.jobId})`);
    } catch {
      toast.error('Failed to trigger forecast');
    }
  }

  const supermarketSelect = (value: string, onChange: (v: string) => void) => (
    <Select value={value} onValueChange={(v) => onChange(v === 'all' ? '' : (v ?? ''))}>
      <SelectTrigger className="w-full">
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
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ingestion & Forecast"
        description="Trigger data ingestion pipelines and forecast jobs"
      />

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
          <CardContent className="space-y-3">
            {supermarketSelect(ingestSupermarket, setIngestSupermarket)}
            <Button
              onClick={handleIngest}
              disabled={triggerIngestion.isPending || !!runningJobs.ingest}
              className="w-full"
            >
              {triggerIngestion.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Triggering…
                </>
              ) : runningJobs.ingest ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Running…
                </>
              ) : ingestSupermarket ? (
                <>
                  <Rocket className="mr-2 size-4" /> Ingest Selected
                </>
              ) : (
                <>
                  <Rocket className="mr-2 size-4" /> Ingest All
                </>
              )}
            </Button>
            {runningJobs.ingest && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Job: {runningJobs.ingest.slice(0, 8)}…</span>
                <Link href="/admin/jobs" className="flex items-center gap-1 hover:underline">
                  View Jobs <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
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
          <CardContent className="space-y-3">
            {supermarketSelect(seedSupermarket, setSeedSupermarket)}
            <Button
              variant="outline"
              onClick={handleSeed}
              disabled={triggerSeed.isPending || !!runningJobs.seed}
              className="w-full"
            >
              {triggerSeed.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Triggering…
                </>
              ) : runningJobs.seed ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Running…
                </>
              ) : seedSupermarket ? (
                'Seed Selected'
              ) : (
                'Seed All'
              )}
            </Button>
            {runningJobs.seed && (
              <div className="flex items-center justify-end text-xs text-muted-foreground">
                <Link href="/admin/jobs" className="flex items-center gap-1 hover:underline">
                  View Jobs <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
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
          <CardContent className="space-y-2">
            <Button
              variant="outline"
              onClick={handleForecast}
              disabled={triggerForecast.isPending || !!runningJobs.forecast}
              className="w-full"
            >
              {triggerForecast.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Triggering…
                </>
              ) : runningJobs.forecast ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Running…
                </>
              ) : (
                'Trigger Full Forecast'
              )}
            </Button>
            {runningJobs.forecast && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Job: {runningJobs.forecast.slice(0, 8)}…</span>
                <Link href="/admin/jobs" className="flex items-center gap-1 hover:underline">
                  View Jobs <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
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
