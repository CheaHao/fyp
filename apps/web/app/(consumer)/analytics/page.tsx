'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { endOfMonth, format, formatDistanceToNow, startOfMonth } from 'date-fns';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronRightIcon,
  Lightbulb,
  MapPin,
  TrendingDown as TrendingDownIcon,
  AlertTriangle,
  ArrowRightLeft,
  Shield,
  ShoppingCart,
  RefreshCw,
  Store,
  Tag,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useCategoryBreakdown,
  useMonthlyAnalytics,
  useRecommendations,
  useSpendingTrends,
  useStoreBreakdown,
} from '@/hooks/use-spending';
import { formatPrice } from '@/lib/utils';
import {
  generateCategoryInsights,
  generateStoreInsights,
  generateTrendInsights,
} from '@/lib/spending-insights';
import {
  SpendingDrilldownSheet,
  type DrilldownFilter,
} from '@/components/consumer/spending-drilldown-sheet';
import type { Recommendation } from '@/types';

/* ── Constants ───────────────────────────────────── */

const PIE_COLORS = ['#3B82F6', '#22C55E', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4'];

const RECOMMENDATION_CONFIG: Record<string, { icon: typeof MapPin; label: string; color: string }> =
  {
    CHEAPER_STORE: { icon: MapPin, label: 'Cheaper Store', color: '#3B82F6' },
    PRICE_DROP_TIMING: { icon: TrendingDownIcon, label: 'Price Drop', color: '#22C55E' },
    BUDGET_INSIGHT: { icon: AlertTriangle, label: 'Budget Alert', color: '#F59E0B' },
    CHEAPER_ALTERNATIVE: { icon: ArrowRightLeft, label: 'Alternative', color: '#8B5CF6' },
    AID_NUDGE: { icon: Shield, label: 'Aid Eligible', color: '#EC4899' },
    OPTIMAL_CART_STORE: { icon: ShoppingCart, label: 'Cart Savings', color: '#06B6D4' },
  };

/* ── Helpers ─────────────────────────────────────── */

function monthDate(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1);
}

function monthRange(month: string) {
  const date = monthDate(month);
  return {
    startDate: startOfMonth(date).toISOString(),
    endDate: endOfMonth(date).toISOString(),
  };
}

function compareMonth(current?: number, previous?: number) {
  if (current == null || previous == null || previous === 0) return null;
  const change = ((current - previous) / previous) * 100;
  return { change, down: change < 0 };
}

/* ── Sub-components ──────────────────────────────── */

function InsightNote({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="flex gap-3 rounded-lg bg-slate-50 p-3.5">
      <div className="mt-0.5 shrink-0">
        <Lightbulb className="size-4 text-amber-500" />
      </div>
      <div className="space-y-1">
        {lines.map((line, i) => (
          <p key={i} className="text-[13px] leading-relaxed text-slate-600">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

function SectionShell({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof BarChart3;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-6">
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100">
          <Icon className="size-4 text-slate-600" />
        </div>
        <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  comparison,
}: {
  label: string;
  value: string;
  comparison: { change: number; down: boolean } | null;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-5">
      <p className="text-[12px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1.5 text-[1.5rem] font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
        {value}
      </p>
      {comparison && (
        <div className="mt-2 flex items-center gap-1">
          {comparison.down ? (
            <ArrowDownRight className="size-3.5 text-emerald-600" />
          ) : (
            <ArrowUpRight className="size-3.5 text-rose-500" />
          )}
          <span
            className={`text-[12px] font-semibold ${comparison.down ? 'text-emerald-600' : 'text-rose-500'}`}
          >
            {Math.abs(comparison.change).toFixed(1)}%
          </span>
          <span className="text-[12px] text-slate-400">vs last month</span>
        </div>
      )}
    </div>
  );
}

function RecommendationCardWeb({ recommendation }: { recommendation: Recommendation }) {
  const config = RECOMMENDATION_CONFIG[recommendation.type] ?? {
    icon: Lightbulb,
    label: recommendation.type,
    color: '#64748B',
  };
  const Icon = config.icon;
  const popularityCount = recommendation.metadata?.popularityCount as number | undefined;

  return (
    <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md">
      <div className="w-1 shrink-0" style={{ backgroundColor: config.color }} />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-center gap-2">
          <Icon className="size-3.5" style={{ color: config.color }} />
          <span
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: config.color }}
          >
            {config.label}
          </span>
          {recommendation.impactAmount != null && recommendation.impactAmount > 0 && (
            <span className="ml-auto text-[13px] font-bold text-primary">
              Save {formatPrice(recommendation.impactAmount)}
            </span>
          )}
        </div>
        <p className="text-[13px] font-semibold text-slate-900">{recommendation.title}</p>
        <p className="text-[12px] leading-relaxed text-slate-500">{recommendation.description}</p>
        {popularityCount != null && popularityCount > 0 && (
          <p className="text-[11px] font-medium text-emerald-600">
            Popular — {popularityCount} {popularityCount === 1 ? 'buyer' : 'buyers'}
          </p>
        )}
      </div>
    </div>
  );
}

function EmptyPlaceholder({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center py-16">
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
      <AlertTriangle className="size-4 shrink-0 text-rose-500" />
      <p className="text-[13px] text-rose-700">{message}</p>
    </div>
  );
}

/* ── Custom Tooltip ──────────────────────────────── */

function ChartTooltip({
  active,
  payload,
  valueFormatter,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string }>;
  labelFormatter?: (label: string) => string;
  valueFormatter?: (value: number) => string;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const formatted = valueFormatter ? valueFormatter(item.value) : formatPrice(item.value);
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <p className="text-[13px] font-semibold text-slate-900">{formatted}</p>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────── */

export default function AnalyticsPage() {
  const queryClient = useQueryClient();
  const monthlyQuery = useMonthlyAnalytics();
  const recommendationsQuery = useRecommendations();

  const months = useMemo(() => {
    const data = monthlyQuery.data?.data ?? [];
    return [...data].sort((a, b) => b.month.localeCompare(a.month));
  }, [monthlyQuery.data]);

  const [selectedMonthIdx, setSelectedMonthIdx] = useState(0);
  const [drilldown, setDrilldown] = useState<DrilldownFilter | null>(null);

  const selectedMonth = months[selectedMonthIdx] ?? null;
  const previousMonth = months[selectedMonthIdx + 1] ?? null;
  const monthLabel = selectedMonth ? format(monthDate(selectedMonth.month), 'MMMM yyyy') : '';
  const dateRange = selectedMonth ? monthRange(selectedMonth.month) : null;

  const categoryQuery = useCategoryBreakdown(dateRange ?? {});
  const storeQuery = useStoreBreakdown(dateRange ?? {});
  const trendQuery = useSpendingTrends({
    period: 'weekly',
    ...dateRange,
  });

  const categories = categoryQuery.data?.data ?? [];
  const stores = storeQuery.data?.data ?? [];
  const trends = trendQuery.data?.data ?? [];
  const recommendations = recommendationsQuery.data?.data ?? [];
  const generatedAt = recommendationsQuery.data?.generatedAt ?? null;

  const totalSpending = selectedMonth?.totalAmount ?? 0;
  const transactionCount = selectedMonth?.transactionCount ?? 0;
  const avgPerTransaction = transactionCount > 0 ? totalSpending / transactionCount : 0;
  const totalComparison = compareMonth(selectedMonth?.totalAmount, previousMonth?.totalAmount);
  const txnComparison = compareMonth(
    selectedMonth?.transactionCount,
    previousMonth?.transactionCount,
  );

  const categoryInsights = useMemo(
    () => generateCategoryInsights(categories, monthLabel),
    [categories, monthLabel],
  );
  const trendInsights = useMemo(
    () => generateTrendInsights(trends, monthLabel),
    [trends, monthLabel],
  );
  const storeInsights = useMemo(
    () => generateStoreInsights(stores, monthLabel),
    [stores, monthLabel],
  );

  const trendChartData = useMemo(
    () =>
      trends.map((t) => ({
        period: t.period,
        total: t.totalAmount,
        transactions: t.transactionCount,
      })),
    [trends],
  );

  const pieData = useMemo(
    () =>
      categories.map((c, i) => ({
        name: c.categoryName,
        value: c.totalAmount,
        percentage: c.percentage,
        categoryId: c.categoryId,
        fill: PIE_COLORS[i % PIE_COLORS.length],
      })),
    [categories],
  );

  const openCategoryDrilldown = useCallback(
    (cat: {
      categoryId: string | null;
      categoryName: string;
      totalAmount: number;
      percentage: number;
    }) => {
      if (!dateRange) return;
      setDrilldown({
        type: 'category',
        id: cat.categoryId,
        label: cat.categoryName,
        totalAmount: cat.totalAmount,
        percentage: cat.percentage,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
    },
    [dateRange],
  );

  const openStoreDrilldown = useCallback(
    (store: {
      storeId: string | null;
      supermarketName: string;
      totalAmount: number;
      percentage: number;
    }) => {
      if (!dateRange) return;
      setDrilldown({
        type: 'store',
        id: store.storeId,
        label: store.supermarketName,
        totalAmount: store.totalAmount,
        percentage: store.percentage,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
    },
    [dateRange],
  );

  const isLoading = monthlyQuery.isLoading;

  /* ── Render ─────────────────────────────────────── */

  return (
    <div className="bg-slate-50/60 pb-16">
      {/* Header */}
      <div className="border-b border-slate-200/60 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:py-8">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Spending Analytics
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Track and understand your grocery spending patterns
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {monthlyQuery.isError ? (
          <div className="py-6">
            <ErrorAlert message="Failed to load spending data. Please try again later." />
          </div>
        ) : (
          <>
            {/* Month Selector */}
            <div className="flex items-center justify-between py-5 sm:py-6">
              <button
                onClick={() => setSelectedMonthIdx((i) => Math.min(i + 1, months.length - 1))}
                disabled={selectedMonthIdx >= months.length - 1}
                className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-30"
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" />
              </button>

              {isLoading ? (
                <Skeleton className="h-6 w-40" />
              ) : selectedMonth ? (
                <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                  {monthLabel}
                </span>
              ) : (
                <span className="text-[13px] text-slate-400">No data yet</span>
              )}

              <button
                onClick={() => setSelectedMonthIdx((i) => Math.max(i - 1, 0))}
                disabled={selectedMonthIdx <= 0}
                className="flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-30"
                aria-label="Next month"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            {/* Summary Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((k) => (
                  <Skeleton key={k} className="h-27.5 rounded-xl" />
                ))}
              </div>
            ) : !selectedMonth ? (
              <EmptyPlaceholder message="Start logging spending to see your analytics." />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <StatCard
                    label="Total Spent"
                    value={formatPrice(totalSpending)}
                    comparison={totalComparison}
                  />
                  <StatCard
                    label="Transactions"
                    value={String(transactionCount)}
                    comparison={txnComparison}
                  />
                  <StatCard
                    label="Avg / Transaction"
                    value={formatPrice(avgPerTransaction)}
                    comparison={null}
                  />
                </div>

                {/* ── Weekly Spending Trend (full width) ── */}
                <div className="mt-6">
                  <SectionShell icon={BarChart3} title="Weekly Spending Trend">
                    {trendQuery.isError ? (
                      <ErrorAlert message="Failed to load trend data" />
                    ) : trendQuery.isLoading ? (
                      <Skeleton className="h-55 w-full rounded-lg" />
                    ) : trends.length === 0 ? (
                      <EmptyPlaceholder message="No trend data this month" />
                    ) : (
                      <div className="space-y-5">
                        <ResponsiveContainer width="100%" height={260}>
                          <AreaChart data={trendChartData}>
                            <defs>
                              <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="hsl(131,52%,35%)" stopOpacity={0.15} />
                                <stop offset="95%" stopColor="hsl(131,52%,35%)" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100" />
                            <XAxis
                              dataKey="period"
                              tick={{ fontSize: 11, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#94a3b8' }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => `RM${v}`}
                              width={60}
                            />
                            <Tooltip
                              content={<ChartTooltip valueFormatter={(v) => formatPrice(v)} />}
                            />
                            <Area
                              type="monotone"
                              dataKey="total"
                              stroke="hsl(131,52%,35%)"
                              strokeWidth={2.5}
                              fill="url(#areaFill)"
                              dot={{
                                r: 4,
                                fill: '#fff',
                                stroke: 'hsl(131,52%,35%)',
                                strokeWidth: 2,
                              }}
                              activeDot={{
                                r: 6,
                                fill: 'hsl(131,52%,35%)',
                                stroke: '#fff',
                                strokeWidth: 2,
                              }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>

                        <InsightNote lines={trendInsights} />
                      </div>
                    )}
                  </SectionShell>
                </div>

                {/* ── Breakdowns row: Category + Store side by side ── */}
                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* ── Category Breakdown ── */}
                  <SectionShell icon={Tag} title="Category Breakdown">
                    {categoryQuery.isError ? (
                      <ErrorAlert message="Failed to load category data" />
                    ) : categoryQuery.isLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((k) => (
                          <Skeleton key={k} className="h-4 w-full" />
                        ))}
                      </div>
                    ) : categories.length === 0 ? (
                      <EmptyPlaceholder message="No category data this month" />
                    ) : (
                      <div className="space-y-5">
                        {/* Pie Chart */}
                        <div className="mx-auto w-48">
                          <ResponsiveContainer width="100%" height={180}>
                            <PieChart>
                              <Pie
                                data={pieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={45}
                                outerRadius={80}
                                paddingAngle={2}
                                dataKey="value"
                                stroke="none"
                                className="cursor-pointer"
                                onClick={(_, idx) => {
                                  const cat = categories[idx];
                                  if (cat) openCategoryDrilldown(cat);
                                }}
                              >
                                {pieData.map((entry, i) => (
                                  <Cell key={i} fill={entry.fill} />
                                ))}
                              </Pie>
                              <Tooltip
                                content={({ active, payload }) => {
                                  if (!active || !payload?.length) return null;
                                  const d = payload[0].payload;
                                  return (
                                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg">
                                      <p className="text-[12px] font-medium text-slate-500">
                                        {d.name}
                                      </p>
                                      <p className="text-[13px] font-bold text-slate-900">
                                        {formatPrice(d.value)} ({d.percentage.toFixed(1)}%)
                                      </p>
                                    </div>
                                  );
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Clickable category list */}
                        <div className="-mx-2 space-y-0.5">
                          {categories.slice(0, 6).map((cat, i) => (
                            <button
                              key={cat.categoryId ?? i}
                              onClick={() => openCategoryDrilldown(cat)}
                              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-slate-50"
                            >
                              <span
                                className="size-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                              />
                              <span className="flex-1 truncate text-[13px] text-slate-700">
                                {cat.categoryName}
                              </span>
                              <span className="text-[12px] font-medium tabular-nums text-slate-500">
                                {cat.percentage.toFixed(1)}%
                              </span>
                              <span className="w-20 text-right text-[12px] font-semibold tabular-nums text-slate-900">
                                {formatPrice(cat.totalAmount)}
                              </span>
                              <ChevronRightIcon className="size-3.5 shrink-0 text-slate-300" />
                            </button>
                          ))}
                        </div>

                        <InsightNote lines={categoryInsights} />
                      </div>
                    )}
                  </SectionShell>

                  {/* ── Store Breakdown ── */}
                  <SectionShell icon={Store} title="Supermarket Breakdown">
                    {storeQuery.isError ? (
                      <ErrorAlert message="Failed to load store data" />
                    ) : storeQuery.isLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((k) => (
                          <Skeleton key={k} className="h-4 w-full" />
                        ))}
                      </div>
                    ) : stores.length === 0 ? (
                      <EmptyPlaceholder message="No store data this month" />
                    ) : (
                      <div className="space-y-5">
                        {/* Clickable store list */}
                        <div className="-mx-2 space-y-1">
                          {stores.slice(0, 6).map((store, i) => {
                            const barWidth = Math.max(store.percentage, 2);
                            return (
                              <button
                                key={store.storeId ?? i}
                                onClick={() => openStoreDrilldown(store)}
                                className="group flex w-full flex-col rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-slate-50"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="text-[13px] font-medium text-slate-700">
                                    {store.supermarketName}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[12px] font-semibold tabular-nums text-slate-900">
                                      {formatPrice(store.totalAmount)}
                                    </span>
                                    <ChevronRightIcon className="size-3.5 shrink-0 text-slate-300" />
                                  </div>
                                </div>
                                <div className="mt-1.5 flex w-full items-center gap-3">
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full transition-all duration-500"
                                      style={{
                                        width: `${barWidth}%`,
                                        backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
                                      }}
                                    />
                                  </div>
                                  <span className="w-12 text-right text-[11px] tabular-nums text-slate-400">
                                    {store.percentage.toFixed(1)}%
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        <InsightNote lines={storeInsights} />
                      </div>
                    )}
                  </SectionShell>
                </div>

                {/* ── Savings Recommendations (full width) ── */}
                <div className="mt-6">
                  <SectionShell icon={Wallet} title="Savings Recommendations">
                    {recommendationsQuery.isError ? (
                      <ErrorAlert message="Failed to load recommendations" />
                    ) : recommendationsQuery.isLoading ? (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {[1, 2, 3].map((k) => (
                          <Skeleton key={k} className="h-20 w-full rounded-xl" />
                        ))}
                      </div>
                    ) : recommendations.length === 0 ? (
                      <EmptyPlaceholder message="No recommendations yet — log more spending to unlock tips" />
                    ) : (
                      <>
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-[11px] text-slate-400">
                            {generatedAt
                              ? `Updated ${formatDistanceToNow(new Date(generatedAt), { addSuffix: true })}`
                              : ''}
                          </p>
                          <button
                            type="button"
                            className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                            disabled={recommendationsQuery.isFetching}
                            onClick={() =>
                              queryClient.invalidateQueries({ queryKey: ['spending', 'recommendations'] })
                            }
                          >
                            <RefreshCw
                              className={`size-3.5 ${recommendationsQuery.isFetching ? 'animate-spin' : ''}`}
                            />
                            Refresh
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {recommendations.slice(0, 6).map((rec, i) => (
                            <RecommendationCardWeb key={i} recommendation={rec} />
                          ))}
                        </div>
                      </>
                    )}
                  </SectionShell>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Drilldown sheet */}
      <SpendingDrilldownSheet filter={drilldown} onClose={() => setDrilldown(null)} />
    </div>
  );
}
