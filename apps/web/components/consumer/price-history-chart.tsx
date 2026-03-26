'use client';

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { PriceHistory } from '@/types';

interface PriceHistoryChartProps {
  data: PriceHistory[];
}

export function PriceHistoryChart({ data }: PriceHistoryChartProps) {
  const chartData = useMemo(() => {
    return data
      .slice()
      .sort((a, b) => new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime())
      .map((h) => ({
        date: new Date(h.observedAt).toLocaleDateString('en-MY', {
          month: 'short',
          day: 'numeric',
        }),
        price: Number(h.price),
      }));
  }, [data]);

  if (chartData.length === 0) {
    return (
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Price History</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No price history available</p>
        </CardContent>
      </Card>
    );
  }

  const prices = chartData.map((d) => d.price);
  const minPrice = Math.floor(Math.min(...prices) * 0.95 * 100) / 100;
  const maxPrice = Math.ceil(Math.max(...prices) * 1.05 * 100) / 100;

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Price History</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis
              domain={[minPrice, maxPrice]}
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => `RM${v.toFixed(2)}`}
            />
            <Tooltip
              formatter={(value: number) => [`RM${value.toFixed(2)}`, 'Price']}
              labelFormatter={(label: string) => label}
            />
            <Line
              type="monotone"
              dataKey="price"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              dot={{ r: 2 }}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
