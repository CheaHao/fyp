'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Rocket } from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePricePredictions, useLatestPrediction, useTriggerForecast } from '@/hooks/use-pricing';
import { formatPrice } from '@/lib/utils';

export default function PredictionsPage() {
  const [productId, setProductId] = useState('');
  const [viewId, setViewId] = useState('');

  const { data: predictionsRes, isLoading } = usePricePredictions(viewId);
  const predictions = predictionsRes?.data ?? [];

  const triggerForecast = useTriggerForecast();

  function handleSearch() {
    setViewId(productId.trim());
  }

  async function handleTrigger() {
    try {
      const result = await triggerForecast.mutateAsync(viewId || undefined);
      toast.success(`Forecast triggered (Job: ${result.jobId})`);
    } catch {
      toast.error('Failed to trigger forecast');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Price Predictions"
        description="View forecast predictions for products"
        actions={
          <Button onClick={handleTrigger} disabled={triggerForecast.isPending}>
            <Rocket className="mr-2 size-4" />
            {viewId ? 'Trigger Forecast for Product' : 'Trigger Full Forecast'}
          </Button>
        }
      />

      <div className="flex items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Product ID</Label>
          <Input
            className="w-80"
            placeholder="Enter product ID…"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
        </div>
        <Button variant="outline" onClick={handleSearch}>
          View Predictions
        </Button>
      </div>

      {viewId && (
        <>
          {isLoading && <p className="text-muted-foreground text-sm">Loading…</p>}
          {!isLoading && predictions.length === 0 && (
            <p className="text-muted-foreground text-sm">No predictions found for this product.</p>
          )}
          {predictions.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {predictions.map((p) => {
                const pctChange = parseFloat(p.pctChange);
                return (
                  <Card key={p.pricePredictionId}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{p.horizonDays}-day Forecast</CardTitle>
                      <CardDescription>
                        {p.modelName} v{p.modelVersion}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Target Date</span>
                          <span>{format(new Date(p.targetDate), 'MMM dd, yyyy')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Base Price</span>
                          <span>{formatPrice(parseFloat(p.basePrice))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Predicted</span>
                          <span className="font-semibold">{formatPrice(parseFloat(p.yhat))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Range</span>
                          <span>
                            {p.yhatLower && p.yhatUpper
                              ? `${formatPrice(parseFloat(p.yhatLower))} – ${formatPrice(parseFloat(p.yhatUpper))}`
                              : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Change</span>
                          <span
                            className={`font-semibold ${pctChange > 0 ? 'text-red-600' : pctChange < 0 ? 'text-green-600' : ''}`}
                          >
                            {pctChange > 0 ? '+' : ''}
                            {pctChange.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {!viewId && (
        <p className="text-muted-foreground text-sm">Enter a Product ID to view predictions.</p>
      )}
    </div>
  );
}
