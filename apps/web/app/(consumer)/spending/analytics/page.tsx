'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useMonthlyAnalytics,
  useCategoryBreakdown,
  useStoreBreakdown,
  useSpendingTrends,
  useRecommendations,
} from '@/hooks/use-spending';
import { RecommendationCard } from '@/components/consumer/recommendation-card';

const PIE_COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--chart-2, 200 70% 50%))',
  'hsl(var(--chart-3, 150 60% 45%))',
  'hsl(var(--chart-4, 30 80% 55%))',
  'hsl(var(--chart-5, 280 65% 55%))',
  '#8884d8',
  '#82ca9d',
  '#ffc658',
  '#ff7300',
  '#a4de6c',
];

export default function SpendingAnalyticsPage() {
  const [trendPeriod, setTrendPeriod] = useState<'weekly' | 'monthly'>('monthly');

  const { data: monthlyData, isLoading: monthlyLoading } = useMonthlyAnalytics();
  const { data: categoryData, isLoading: categoryLoading } = useCategoryBreakdown();
  const { data: storeData, isLoading: storeLoading } = useStoreBreakdown();
  const { data: trendsData, isLoading: trendsLoading } = useSpendingTrends(trendPeriod);
  const { data: recsData, isLoading: recsLoading } = useRecommendations();

  const monthly = (monthlyData as any)?.data ?? monthlyData ?? [];
  const categories = (categoryData as any)?.data ?? categoryData ?? [];
  const stores = (storeData as any)?.data ?? storeData ?? [];
  const trends = (trendsData as any)?.data ?? trendsData ?? [];
  const recommendations = (recsData as any)?.data ?? recsData ?? [];

  return (
    <div className="space-y-6">
      <Link
        href="/spending"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to spending
      </Link>

      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Spending Analytics</h1>
        <p className="text-muted-foreground text-sm md:text-base mt-1">
          Visualize your spending patterns and get insights
        </p>
      </div>

      {/* Monthly Overview */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Monthly Spending</CardTitle>
        </CardHeader>
        <CardContent>
          {monthlyLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : Array.isArray(monthly) && monthly.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => `RM${v}`} />
                <Tooltip formatter={(value: number) => [`RM${value.toFixed(2)}`, 'Total']} />
                <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
          )}
        </CardContent>
      </Card>

      {/* Category and Store breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Breakdown */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base md:text-lg">By Category</CardTitle>
          </CardHeader>
          <CardContent>
            {categoryLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : Array.isArray(categories) && categories.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="total"
                    nameKey="categoryName"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ categoryName, percentage }: any) =>
                      `${categoryName} (${percentage.toFixed(0)}%)`
                    }
                    labelLine={false}
                  >
                    {categories.map((_: any, i: number) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`RM${value.toFixed(2)}`, 'Spent']} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Store Breakdown */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-base md:text-lg">By Store</CardTitle>
          </CardHeader>
          <CardContent>
            {storeLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : Array.isArray(stores) && stores.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={stores} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => `RM${v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="supermarketName"
                    tick={{ fontSize: 11 }}
                    width={100}
                  />
                  <Tooltip formatter={(value: number) => [`RM${value.toFixed(2)}`, 'Spent']} />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Trends */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base md:text-lg">Spending Trends</CardTitle>
          <Tabs
            value={trendPeriod}
            onValueChange={(v) => setTrendPeriod(v as 'weekly' | 'monthly')}
          >
            <TabsList className="h-8">
              <TabsTrigger value="weekly" className="text-xs px-2.5">
                Weekly
              </TabsTrigger>
              <TabsTrigger value="monthly" className="text-xs px-2.5">
                Monthly
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {trendsLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : Array.isArray(trends) && trends.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => `RM${v}`} />
                <Tooltip formatter={(value: number) => [`RM${value.toFixed(2)}`, 'Total']} />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
          )}
        </CardContent>
      </Card>

      {/* Recommendations */}
      <div>
        <h2 className="text-lg md:text-xl font-semibold tracking-tight mb-4">Recommendations</h2>
        {recsLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        ) : Array.isArray(recommendations) && recommendations.length > 0 ? (
          <div className="space-y-3">
            {recommendations.map((rec: any, i: number) => (
              <RecommendationCard key={i} recommendation={rec} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Keep tracking your spending to get personalized recommendations.
          </p>
        )}
      </div>
    </div>
  );
}
