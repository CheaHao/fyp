import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import { BarChart3, ChevronRight, Store } from 'lucide-react-native';
import { Card, EmptyState } from '@/components/ui';
import {
  useCategoryBreakdown,
  useMonthlyAnalytics,
  useSpendingTrends,
  useStoreBreakdown,
} from '@/hooks/use-spending-analytics';
import { radius, shadows, spacing, typography, useTheme } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';
import type { SpendingTrend } from '@/types';

const PIE_COLORS = ['#3B82F6', '#22C55E', '#F59E0B', '#8B5CF6', '#EC4899'];
const CHART_HEIGHT = 190;
const CHART_TOP = 16;
const CHART_BOTTOM = 30;
const CHART_PADDING = 20;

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
  return {
    change,
    down: change < 0,
  };
}

function pieSlice(cx: number, cy: number, radiusSize: number, start: number, end: number) {
  const startAngle = ((start - 90) * Math.PI) / 180;
  const endAngle = ((end - 90) * Math.PI) / 180;
  const x1 = cx + radiusSize * Math.cos(startAngle);
  const y1 = cy + radiusSize * Math.sin(startAngle);
  const x2 = cx + radiusSize * Math.cos(endAngle);
  const y2 = cy + radiusSize * Math.sin(endAngle);
  const largeArcFlag = end - start > 180 ? 1 : 0;

  return `M ${cx} ${cy} L ${x1} ${y1} A ${radiusSize} ${radiusSize} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
}

function buildTrendPoints(data: SpendingTrend[], width: number) {
  if (data.length === 0) return { points: [], labels: [] as number[] };

  const usableWidth = Math.max(width - CHART_PADDING * 2, 40);
  const bottomY = CHART_HEIGHT - CHART_BOTTOM;
  const graphHeight = bottomY - CHART_TOP;
  const max = Math.max(...data.map((item) => item.total), 1);
  const min = Math.min(...data.map((item) => item.total), 0);
  const paddedMax = max + (max - min || max) * 0.15;
  const paddedMin = Math.max(0, min - (max - min || max) * 0.1);
  const spread = Math.max(paddedMax - paddedMin, 1);
  const stepX = data.length === 1 ? 0 : usableWidth / (data.length - 1);

  const points = data.map((item, index) => {
    const x = CHART_PADDING + stepX * index;
    const y = CHART_TOP + ((paddedMax - item.total) / spread) * graphHeight;
    return { ...item, x, y };
  });

  const labels = Array.from({ length: 4 }, (_, index) => paddedMin + (spread * (3 - index)) / 3);
  return { points, labels };
}

function SectionCard({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = useTheme();

  return (
    <Card
      style={StyleSheet.flatten([
        styles.sectionCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ])}
    >
      {children}
    </Card>
  );
}

function Note({ text }: { text: string }) {
  const theme = useTheme();

  return (
    <View style={[styles.note, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.noteAccent, { backgroundColor: theme.colors.primary }]} />
      <Text style={[typography.body, { color: theme.colors.textSecondary, flex: 1 }]}>{text}</Text>
    </View>
  );
}

function TrendChart({
  data,
  selectedIndex,
  onSelect,
  width,
}: {
  data: SpendingTrend[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  width: number;
}) {
  const theme = useTheme();
  const chart = buildTrendPoints(data, width);
  const path = chart.points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');

  return (
    <Svg width={width} height={CHART_HEIGHT}>
      {chart.labels.map((label, index) => {
        const y = CHART_TOP + ((CHART_HEIGHT - CHART_TOP - CHART_BOTTOM) * index) / 3;
        return (
          <React.Fragment key={label}>
            <SvgText x={0} y={y + 4} fontSize="11" fill={theme.colors.primary}>
              {formatPrice(label)}
            </SvgText>
            <Line
              x1={CHART_PADDING}
              x2={width - CHART_PADDING}
              y1={y}
              y2={y}
              stroke={theme.colors.border}
              strokeDasharray="4 6"
            />
          </React.Fragment>
        );
      })}

      {chart.points.length > 1 ? (
        <Path d={path} fill="none" stroke={theme.colors.primaryLight} strokeWidth={3} strokeLinecap="round" />
      ) : null}

      {chart.points.map((point, index) => {
        const active = index === selectedIndex;
        return (
          <React.Fragment key={point.period}>
            <Circle
              cx={point.x}
              cy={point.y}
              r={active ? 6 : 5}
              fill={theme.colors.primary}
              stroke={active ? theme.colors.background : theme.colors.primary}
              strokeWidth={active ? 3 : 0}
              onPress={() => onSelect(index)}
            />
            <SvgText
              x={point.x}
              y={CHART_HEIGHT - 6}
              fontSize="11"
              fontWeight={active ? '700' : '500'}
              fill={theme.colors.primary}
              textAnchor="middle"
            >
              {`Week ${index + 1}`}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

export default function AnalyticsScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const [selectedMonth, setSelectedMonth] = React.useState<string | null>(null);
  const [selectedWeekIndex, setSelectedWeekIndex] = React.useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null);
  const [selectedStoreId, setSelectedStoreId] = React.useState<string | null>(null);

  const monthlyQuery = useMonthlyAnalytics();
  const monthly = monthlyQuery.data ?? [];

  React.useEffect(() => {
    if (monthly.length > 0 && !monthly.some((item) => item.month === selectedMonth)) {
      setSelectedMonth(monthly[0].month);
    }
  }, [monthly, selectedMonth]);

  const activeMonth = selectedMonth ?? monthly[0]?.month;
  const range = activeMonth ? monthRange(activeMonth) : undefined;

  const categoryQuery = useCategoryBreakdown(range);
  const storeQuery = useStoreBreakdown(range);
  const trendQuery = useSpendingTrends(
    activeMonth
      ? {
          period: 'weekly',
          startDate: range?.startDate,
          endDate: range?.endDate,
        }
      : { period: 'weekly' },
  );

  const categories = categoryQuery.data ?? [];
  const stores = storeQuery.data ?? [];
  const weeklyTrend = [...(trendQuery.data ?? [])].reverse();

  React.useEffect(() => {
    setSelectedWeekIndex(weeklyTrend.length > 0 ? weeklyTrend.length - 1 : 0);
  }, [trendQuery.data, activeMonth]);

  React.useEffect(() => {
    if (categories.length > 0 && !categories.some((item) => item.categoryId === selectedCategoryId)) {
      setSelectedCategoryId(categories[0].categoryId);
    }
  }, [categories, selectedCategoryId]);

  React.useEffect(() => {
    if (stores.length > 0 && !stores.some((item) => item.storeId === selectedStoreId)) {
      setSelectedStoreId(stores[0].storeId);
    }
  }, [stores, selectedStoreId]);

  const isLoading =
    monthlyQuery.isLoading ||
    (activeMonth != null && categoryQuery.isLoading && storeQuery.isLoading && trendQuery.isLoading);

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (monthly.length === 0) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <EmptyState
          icon={<BarChart3 size={36} color={theme.colors.primary} />}
          title="No spending analytics yet"
          description="Log some purchases and this page will show your monthly analytics."
        />
      </View>
    );
  }

  const visibleMonths = monthly.slice(0, 6);
  const activeMonthIndex = monthly.findIndex((item) => item.month === activeMonth);
  const currentMonth = activeMonthIndex >= 0 ? monthly[activeMonthIndex] : monthly[0];
  const previousMonth = activeMonthIndex >= 0 ? monthly[activeMonthIndex + 1] : monthly[1];
  const monthCompare = compareMonth(currentMonth?.total, previousMonth?.total);
  const monthLabel = activeMonth ? format(monthDate(activeMonth), 'MMM yyyy') : '';
  const previousMonthLabel = previousMonth ? format(monthDate(previousMonth.month), 'MMM yyyy') : '';
  const chartWidth = width - spacing['2xl'] * 2 - spacing.lg * 2;
  const topCategory = categories[0];
  const topStore = stores[0];
  const peakWeek = weeklyTrend.reduce<SpendingTrend | null>(
    (best, item) => (!best || item.total > best.total ? item : best),
    null,
  );
  const selectedCategory =
    categories.find((item) => item.categoryId === selectedCategoryId) ?? categories[0];
  const selectedStore = stores.find((item) => item.storeId === selectedStoreId) ?? stores[0];
  const pieData = (() => {
    const top = categories.slice(0, 5);
    const remaining = categories.slice(5).reduce((sum, item) => sum + item.total, 0);

    if (remaining <= 0) return top;

    return [
      ...top.slice(0, 4),
      {
        categoryId: 'others',
        categoryName: 'Others',
        total: remaining,
        itemCount: 0,
        percentage: Math.max(0, 100 - top.slice(0, 4).reduce((sum, item) => sum + item.percentage, 0)),
      },
    ];
  })();

  async function refreshAll() {
    await Promise.all([
      monthlyQuery.refetch(),
      categoryQuery.refetch(),
      storeQuery.refetch(),
      trendQuery.refetch(),
    ]);
  }

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={
            monthlyQuery.isRefetching ||
            categoryQuery.isRefetching ||
            storeQuery.isRefetching ||
            trendQuery.isRefetching
          }
          onRefresh={refreshAll}
          tintColor={theme.colors.primary}
        />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.monthTabs}>
        {visibleMonths.map((item) => {
          const active = item.month === activeMonth;

          return (
            <TouchableOpacity
              key={item.month}
              activeOpacity={0.85}
              onPress={() => setSelectedMonth(item.month)}
              style={styles.monthTab}
            >
              <Text style={[styles.monthName, { color: active ? theme.colors.primary : theme.colors.textSecondary }]}>
                {format(monthDate(item.month), 'MMM').toUpperCase()}
              </Text>
              <Text style={[styles.monthYear, { color: active ? theme.colors.primary : theme.colors.textSecondary }]}>
                {format(monthDate(item.month), 'yyyy')}
              </Text>
              <View
                style={[
                  styles.monthUnderline,
                  {
                    backgroundColor: active ? theme.colors.primary : 'transparent',
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <SectionCard>
        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>Total Spent</Text>
        <View style={styles.totalRow}>
          <Text style={[styles.totalValue, { color: theme.colors.text }]}>{formatPrice(currentMonth?.total ?? 0)}</Text>
          {monthCompare ? (
            <Text style={[styles.deltaText, { color: theme.colors.primary }]}>
              {`${monthCompare.down ? '↘' : '↗'} ${Math.abs(monthCompare.change).toFixed(1)}%`}
            </Text>
          ) : null}
        </View>
        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
          {monthCompare
            ? `${monthCompare.down ? 'less' : 'more'} than ${previousMonthLabel}`
            : `Spending summary for ${monthLabel}`}
        </Text>
      </SectionCard>

      <SectionCard>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Spending by Category</Text>

        {pieData.length > 0 ? (
          <>
            <View style={styles.pieWrap}>
              <Svg width={180} height={180}>
                {pieData.reduce(
                  (acc, item, index) => {
                    const angle = (item.percentage / 100) * 360;
                    if (angle <= 0) return acc;

                    acc.paths.push(
                      <Path
                        key={item.categoryId}
                        d={pieSlice(90, 90, 72, acc.start, acc.start + angle)}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                        onPress={() => setSelectedCategoryId(item.categoryId)}
                      />,
                    );
                    acc.start += angle;
                    return acc;
                  },
                  { start: 0, paths: [] as React.ReactNode[] },
                ).paths}
              </Svg>
            </View>

            <View style={styles.list}>
              {pieData.map((item, index) => (
                <TouchableOpacity
                  key={item.categoryId}
                  activeOpacity={0.85}
                  onPress={() => setSelectedCategoryId(item.categoryId)}
                  style={[
                    styles.listRow,
                    {
                      backgroundColor:
                        selectedCategory?.categoryId === item.categoryId
                          ? theme.colors.surfaceHover
                          : theme.colors.surface,
                    },
                  ]}
                >
                  <View style={styles.listLeft}>
                    <View style={[styles.dot, { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }]} />
                    <Text style={[typography.body, { color: theme.colors.text }]}>{item.categoryName}</Text>
                  </View>
                  <View style={styles.listRight}>
                    <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>{formatPrice(item.total)}</Text>
                    <ChevronRight size={16} color={theme.colors.textSecondary} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            <Note
              text={
                topCategory
                  ? `You spent the most on ${topCategory.categoryName} in ${monthLabel}.`
                  : `No category breakdown available for ${monthLabel}.`
              }
            />
          </>
        ) : (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>No category data for this month.</Text>
        )}
      </SectionCard>

      <SectionCard>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Spending Trend Over Time</Text>

        {weeklyTrend.length > 0 ? (
          <>
            <TrendChart
              data={weeklyTrend}
              selectedIndex={selectedWeekIndex}
              onSelect={setSelectedWeekIndex}
              width={chartWidth}
            />

            <Note
              text={
                peakWeek
                  ? `Your spending peaked at Week ${weeklyTrend.findIndex((item) => item.period === peakWeek.period) + 1} with ${formatPrice(peakWeek.total)}. Consider reviewing purchases during this period.`
                  : 'No weekly trend available for this month.'
              }
            />
          </>
        ) : (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>No weekly trend available for this month.</Text>
        )}
      </SectionCard>

      <SectionCard>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Spending by Store</Text>

        {stores.length > 0 ? (
          <>
            <View style={styles.list}>
              {stores.slice(0, 6).map((item) => {
                const widthPercent = topStore
                  ? (`${(item.total / topStore.total) * 100}%` as `${number}%`)
                  : ('0%' as const);
                const active = selectedStore?.storeId === item.storeId;

                return (
                  <TouchableOpacity
                    key={item.storeId}
                    activeOpacity={0.85}
                    onPress={() => setSelectedStoreId(item.storeId)}
                    style={[
                      styles.storeRow,
                      {
                        backgroundColor: active ? theme.colors.surfaceHover : theme.colors.surface,
                      },
                    ]}
                  >
                    <View style={styles.storeTopRow}>
                      <View style={styles.storeNameWrap}>
                        <Store size={16} color={theme.colors.textSecondary} />
                        <Text style={[typography.body, { color: theme.colors.text }]}>{item.storeName}</Text>
                      </View>
                      <View style={styles.listRight}>
                        <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>{formatPrice(item.total)}</Text>
                        <ChevronRight size={16} color={theme.colors.textSecondary} />
                      </View>
                    </View>

                    <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
                      <View style={[styles.trackFill, { backgroundColor: theme.colors.primary, width: widthPercent }]} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Note
              text={
                topStore
                  ? `You spent the most at ${topStore.storeName} this month. Consider comparing prices across stores for better savings.`
                  : 'No store data available for this month.'
              }
            />
          </>
        ) : (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>No store data for this month.</Text>
        )}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing['2xl'], gap: spacing.lg, paddingBottom: spacing['4xl'] },
  monthTabs: { gap: spacing.lg, paddingBottom: spacing.xs },
  monthTab: { alignItems: 'flex-start', gap: 2 },
  monthName: { fontSize: 22, lineHeight: 26, fontWeight: '700' },
  monthYear: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  monthUnderline: { width: 34, height: 3, borderRadius: radius.full, marginTop: spacing.xs },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.md,
  },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  totalValue: { fontSize: 40, lineHeight: 46, fontWeight: '800' },
  deltaText: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
  sectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  pieWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  list: { gap: spacing.xs },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  listLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  listRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderRadius: 16,
    padding: spacing.md,
  },
  noteAccent: { width: 4, borderRadius: radius.full, alignSelf: 'stretch' },
  storeRow: { borderRadius: 16, padding: spacing.sm, gap: spacing.sm },
  storeTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  storeNameWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  track: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: radius.full },
});
