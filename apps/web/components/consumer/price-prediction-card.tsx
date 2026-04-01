'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { PricePrediction } from '@/types';

interface PricePredictionCardProps {
  predictions: PricePrediction[];
  historyCount?: number;
}

export function PricePredictionCard({ predictions, historyCount = 0 }: PricePredictionCardProps) {
  if (predictions.length === 0) {
    const hasEnoughHistory = historyCount >= 5;

    return (
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Price Predictions</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {hasEnoughHistory
              ? 'No predictions available'
              : 'Not enough data for prediction.'}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Price Predictions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {predictions.map((pred) => {
          const pctChange = Number(pred.pctChange);
          const isUp = pctChange > 0;
          const isDown = pctChange < 0;

          return (
            <div
              key={pred.pricePredictionId}
              className="flex items-center justify-between py-2 border-b last:border-0"
            >
              <div className="space-y-0.5">
                <p className="text-xs text-muted-foreground">
                  {pred.horizonDays}-day forecast (
                  {new Date(pred.targetDate).toLocaleDateString('en-MY', {
                    month: 'short',
                    day: 'numeric',
                  })}
                  )
                </p>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">RM{Number(pred.yhat).toFixed(2)}</span>
                  {pred.yhatLower && pred.yhatUpper && (
                    <span className="text-xs text-muted-foreground">
                      (RM{Number(pred.yhatLower).toFixed(2)} – RM{Number(pred.yhatUpper).toFixed(2)}
                      )
                    </span>
                  )}
                </div>
              </div>
              <Badge
                variant={isDown ? 'default' : isUp ? 'destructive' : 'secondary'}
                className="gap-1"
              >
                {isUp ? (
                  <TrendingUp className="size-3" />
                ) : isDown ? (
                  <TrendingDown className="size-3" />
                ) : (
                  <Minus className="size-3" />
                )}
                {Math.abs(pctChange).toFixed(1)}%
              </Badge>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">
          Benchmark: RM{Number(predictions[0].basePrice).toFixed(2)}
        </p>
        <p className="text-[10px] text-muted-foreground pt-1">
          Model: {predictions[0].modelName} v{predictions[0].modelVersion}
        </p>
      </CardContent>
    </Card>
  );
}
