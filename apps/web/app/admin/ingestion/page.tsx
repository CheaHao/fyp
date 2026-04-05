'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Rocket, Database, RefreshCw, Loader2, ExternalLink, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { UserRole } from '@valuetrack/shared-types';

import { ConfirmDialog } from '@/components/admin/confirm-dialog';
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
import {
  useIngestionAdapters,
  useStopIngestion,
  useTriggerIngestion,
  useTriggerSeed,
} from '@/hooks/use-ingestion';
import { useQueues } from '@/hooks/use-jobs';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useStopForecast, useTriggerForecast } from '@/hooks/use-pricing';
import { useAuth } from '@/components/providers/auth-provider';
import type { IngestionAdapter } from '@/types';

export default function IngestionPage() {
  const [ingestSupermarket, setIngestSupermarket] = useState('');
  const [seedSupermarket, setSeedSupermarket] = useState('');
  const [queuedJobs, setQueuedJobs] = useState<Record<string, string>>({});

  const { hasMinRole: checkRole } = useAuth();
  const isManager = checkRole(UserRole.MANAGER);

  const { data: adaptersRes, isLoading: loadingAdapters } = useIngestionAdapters();
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const { data: queuesRes } = useQueues();
  const supermarkets = supermarketsRes?.data ?? [];
  const adapters = adaptersRes?.adapters ?? [];
  const queues = queuesRes?.queues ?? [];
  const ingestionQueue = queues.find((queue) => queue.name === 'ingestion');
  const forecastQueue = queues.find((queue) => queue.name === 'forecast');

  const triggerIngestion = useTriggerIngestion();
  const stopIngestion = useStopIngestion();
  const triggerSeed = useTriggerSeed();
  const triggerForecast = useTriggerForecast();
  const stopForecast = useStopForecast();

  const isIngestionRunning = (ingestionQueue?.active ?? 0) > 0;
  const isForecastRunning = (forecastQueue?.active ?? 0) > 0;
  const isIngestionQueued = !!queuedJobs.ingest;
  const isForecastQueued = !!queuedJobs.forecast;
  const isIngestionBusy = triggerIngestion.isPending || isIngestionQueued || isIngestionRunning;
  const isForecastBusy = triggerForecast.isPending || isForecastQueued || isForecastRunning;

  useEffect(() => {
    const isIdle =
      (ingestionQueue?.active ?? 0) === 0 &&
      (ingestionQueue?.waiting ?? 0) === 0 &&
      (ingestionQueue?.delayed ?? 0) === 0;

    if (!queuedJobs.ingest || !isIdle) return;

    setQueuedJobs((prev) => {
      const next = { ...prev };
      delete next.ingest;
      return next;
    });
  }, [ingestionQueue?.active, ingestionQueue?.waiting, ingestionQueue?.delayed, queuedJobs.ingest]);

  useEffect(() => {
    const isIdle =
      (forecastQueue?.active ?? 0) === 0 &&
      (forecastQueue?.waiting ?? 0) === 0 &&
      (forecastQueue?.delayed ?? 0) === 0;

    if (!queuedJobs.forecast || !isIdle) return;

    setQueuedJobs((prev) => {
      const next = { ...prev };
      delete next.forecast;
      return next;
    });
  }, [forecastQueue?.active, forecastQueue?.waiting, forecastQueue?.delayed, queuedJobs.forecast]);

  async function handleIngest() {
    try {
      const result = await triggerIngestion.mutateAsync(ingestSupermarket || undefined);
      if (result.requestId) {
        toast.success('Ingestion request submitted for manager approval');
      } else {
        setQueuedJobs((prev) => ({ ...prev, ingest: result.jobId! }));
        toast.success('Ingestion triggered');
      }
    } catch {
      toast.error('Failed to trigger ingestion');
    }
  }

  async function handleStopIngestion() {
    try {
      await stopIngestion.mutateAsync();
      toast.success('Stop requested for ingestion');
    } catch {
      toast.error('Failed to stop ingestion');
    }
  }

  async function handleSeed() {
    try {
      const result = await triggerSeed.mutateAsync(seedSupermarket || undefined);
      if (result.requestId) {
        toast.success('Seed request submitted for manager approval');
      } else {
        toast.success('Product seed triggered');
      }
    } catch {
      toast.error('Failed to trigger seed');
    }
  }

  async function handleForecast() {
    try {
      const result = await triggerForecast.mutateAsync(undefined);
      if (result.requestId) {
        toast.success('Forecast request submitted for manager approval');
      } else {
        setQueuedJobs((prev) => ({ ...prev, forecast: result.jobId! }));
        toast.success(`Full forecast triggered (Job: ${result.jobId})`);
      }
    } catch {
      toast.error('Failed to trigger forecast');
    }
  }

  async function handleStopForecast() {
    try {
      await stopForecast.mutateAsync();
      toast.success('Stop requested for forecast');
    } catch {
      toast.error('Failed to stop forecast');
    }
  }

  const supermarketSelect = (value: string, onChange: (v: string) => void, disabled = false) => (
    <Select value={value} onValueChange={(v) => onChange(v === 'all' ? '' : (v ?? ''))}>
      <SelectTrigger className="w-full" disabled={disabled}>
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
            {supermarketSelect(ingestSupermarket, setIngestSupermarket, isIngestionBusy)}
            <div className="flex gap-2">
              <Button onClick={handleIngest} disabled={isIngestionBusy} className="flex-1">
                {triggerIngestion.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />{' '}
                    {isManager ? 'Triggering...' : 'Requesting...'}
                  </>
                ) : isIngestionBusy ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> Ingesting
                  </>
                ) : ingestSupermarket ? (
                  <>
                    {isManager ? (
                      <Rocket className="mr-2 size-4" />
                    ) : (
                      <ShieldCheck className="mr-2 size-4" />
                    )}
                    {isManager ? 'Ingest Selected' : 'Request Ingest Selected'}
                  </>
                ) : (
                  <>
                    {isManager ? (
                      <Rocket className="mr-2 size-4" />
                    ) : (
                      <ShieldCheck className="mr-2 size-4" />
                    )}
                    {isManager ? 'Ingest All' : 'Request Ingest All'}
                  </>
                )}
              </Button>
              {isManager && isIngestionRunning ? (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="destructive"
                      disabled={stopIngestion.isPending}
                      className="shrink-0"
                    >
                      {stopIngestion.isPending ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" /> Stopping...
                        </>
                      ) : (
                        'Stop'
                      )}
                    </Button>
                  }
                  title="Stop ingestion?"
                  description="Are you really sure you want to stop the ingestion?"
                  confirmLabel="Stop"
                  onConfirm={handleStopIngestion}
                />
              ) : null}
            </div>
            {isIngestionBusy && (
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
              <Database className="size-4" />
              Seed Products
            </CardTitle>
            <CardDescription>
              Runs automatically after scraping. Use manual trigger for one-off reseeds.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {supermarketSelect(seedSupermarket, setSeedSupermarket)}
            <Button
              variant="outline"
              onClick={handleSeed}
              disabled={triggerSeed.isPending}
              className="w-full"
            >
              {triggerSeed.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />{' '}
                  {isManager ? 'Triggering...' : 'Requesting...'}
                </>
              ) : seedSupermarket ? (
                isManager ? (
                  'Seed Selected'
                ) : (
                  'Request Seed Selected'
                )
              ) : isManager ? (
                'Seed All'
              ) : (
                'Request Seed All'
              )}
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
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleForecast}
                disabled={isForecastBusy}
                className="flex-1"
              >
                {triggerForecast.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />{' '}
                    {isManager ? 'Triggering...' : 'Requesting...'}
                  </>
                ) : isForecastBusy ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" /> Forecasting
                  </>
                ) : isManager ? (
                  'Trigger Full Forecast'
                ) : (
                  'Request Full Forecast'
                )}
              </Button>
              {isManager && isForecastRunning ? (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="destructive"
                      disabled={stopForecast.isPending}
                      className="shrink-0"
                    >
                      {stopForecast.isPending ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" /> Stopping...
                        </>
                      ) : (
                        'Stop'
                      )}
                    </Button>
                  }
                  title="Stop forecast?"
                  description="Are you really sure you want to stop the forecast?"
                  confirmLabel="Stop"
                  onConfirm={handleStopForecast}
                />
              ) : null}
            </div>
            {isForecastBusy && (
              <div className="flex items-center justify-end text-xs text-muted-foreground">
                <Link href="/admin/jobs" className="flex items-center gap-1 hover:underline">
                  View Jobs <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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
