import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import { BarChart3, ChevronRight, Lightbulb, RefreshCw } from 'lucide-react-native';
import { Button, Card, EmptyState, Input } from '@/components/ui';
import { useMonthlyAnalytics, useSpendingTrends } from '@/hooks/use-spending-analytics';
import { useSpending, useUpdateSpending } from '@/hooks/use-spending';
import { useQueryClient } from '@tanstack/react-query';
import { useRecommendations } from '@/hooks/use-recommendations';
import { RecommendationCard } from '@/components/spending/recommendation-card';
import { useStores, useSupermarkets } from '@/hooks/use-retailers';
import { API_BASE_URL } from '@/lib/constants';
import { getSupermarketImage } from '@/lib/supermarket-branding';
import { radius, shadows, spacing, typography, useTheme } from '@/lib/theme';
import { formatDate, formatDateTime, formatPrice } from '@/lib/utils';
import {
  generateCategoryInsights,
  generateTrendInsights,
  generateSupermarketInsights,
} from '@/lib/spending-insights';
import { RecommendationType } from '@/types';
import type { CreateSpendingItemInput, SpendingTrend, SpendingTransaction } from '@/types';

const SAVINGS_RECOMMENDATION_TYPES = [
  RecommendationType.CHEAPER_STORE,
  RecommendationType.PRICE_DROP_TIMING,
  RecommendationType.CHEAPER_ALTERNATIVE,
  RecommendationType.OPTIMAL_CART_STORE,
] as const;

const PIE_COLORS = ['#3B82F6', '#22C55E', '#F59E0B', '#8B5CF6', '#EC4899'];
const CHART_HEIGHT = 190;
const CHART_TOP = 16;
const CHART_BOTTOM = 30;
const CHART_LEFT_GUTTER = 62;
const CHART_RIGHT_GUTTER = 16;
const TAB_OPTIONS = ['analytics', 'history', 'tips'] as const;

type SpendingTab = (typeof TAB_OPTIONS)[number];

type SpendingEditDraft = {
  occurredAt: string;
  items: Array<{
    spendingItemId: string;
    productId: string | null;
    productName: string;
    productImageUrl: string | null;
    quantity: string;
    unitPrice: string;
  }>;
};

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
  // A full 360° arc is degenerate in SVG (start === end point), so draw a full circle instead
  if (end - start >= 359.99) {
    return [
      `M ${cx - radiusSize} ${cy}`,
      `A ${radiusSize} ${radiusSize} 0 1 1 ${cx + radiusSize} ${cy}`,
      `A ${radiusSize} ${radiusSize} 0 1 1 ${cx - radiusSize} ${cy}`,
      'Z',
    ].join(' ');
  }

  const startAngle = ((start - 90) * Math.PI) / 180;
  const endAngle = ((end - 90) * Math.PI) / 180;
  const x1 = cx + radiusSize * Math.cos(startAngle);
  const y1 = cy + radiusSize * Math.sin(startAngle);
  const x2 = cx + radiusSize * Math.cos(endAngle);
  const y2 = cy + radiusSize * Math.sin(endAngle);
  const largeArcFlag = end - start > 180 ? 1 : 0;

  return `M ${cx} ${cy} L ${x1} ${y1} A ${radiusSize} ${radiusSize} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
}

function resolveImageUri(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

function formatHistoryGroupDate(dateStr: string) {
  return format(new Date(dateStr), 'EEEE, d MMM');
}

function buildTransactionDraft(transaction: SpendingTransaction): SpendingEditDraft {
  return {
    occurredAt: format(new Date(transaction.occurredAt), 'yyyy-MM-dd'),
    items: (transaction.items ?? []).map((item) => ({
      spendingItemId: item.spendingItemId,
      productId: item.productId ?? null,
      productName: item.product?.name ?? 'Item',
      productImageUrl: resolveImageUri(item.product?.imageUrl),
      quantity: String(Number(item.quantity ?? 0)),
      unitPrice: String(Number(item.unitPrice ?? 0)),
    })),
  };
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function calculateDraftItemTotal(quantityText: string, unitPriceText: string) {
  const quantity = Number.parseFloat(quantityText);
  const unitPrice = Number.parseFloat(unitPriceText);
  if (
    !Number.isFinite(quantity) ||
    !Number.isFinite(unitPrice) ||
    quantity <= 0 ||
    unitPrice <= 0
  ) {
    return 0;
  }
  return roundMoney(quantity * unitPrice);
}

function buildTrendPoints(data: SpendingTrend[], width: number) {
  if (data.length === 0) return { points: [], labels: [] as number[] };

  const usableWidth = Math.max(width - CHART_LEFT_GUTTER - CHART_RIGHT_GUTTER, 40);
  const bottomY = CHART_HEIGHT - CHART_BOTTOM;
  const graphHeight = bottomY - CHART_TOP;
  const max = Math.max(...data.map((item) => item.total), 1);
  const min = Math.min(...data.map((item) => item.total), 0);
  const paddedMax = max + (max - min || max) * 0.15;
  const paddedMin = Math.max(0, min - (max - min || max) * 0.1);
  const spread = Math.max(paddedMax - paddedMin, 1);
  const stepX = data.length === 1 ? 0 : usableWidth / (data.length - 1);

  const points = data.map((item, index) => {
    const x = CHART_LEFT_GUTTER + stepX * index;
    const y = CHART_TOP + ((paddedMax - item.total) / spread) * graphHeight;
    return { ...item, x, y };
  });

  const labels = Array.from({ length: 4 }, (_, index) => paddedMin + (spread * (3 - index)) / 3);
  return { points, labels };
}

function buildCategoryBreakdown(transactions: SpendingTransaction[]) {
  const grouped = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      total: number;
      itemCount: number;
      percentage: number;
    }
  >();

  for (const transaction of transactions) {
    for (const item of transaction.items ?? []) {
      const categoryName = item.product?.categoryName ?? 'Uncategorized';
      const key = categoryName.toLowerCase();
      const lineTotal = Number(item.lineTotal ?? 0);
      const existing = grouped.get(key);

      if (existing) {
        existing.total += lineTotal;
        existing.itemCount += 1;
      } else {
        grouped.set(key, {
          categoryId: key,
          categoryName,
          total: lineTotal,
          itemCount: 1,
          percentage: 0,
        });
      }
    }
  }

  const rows = Array.from(grouped.values()).sort((a, b) => b.total - a.total);
  const total = rows.reduce((sum, item) => sum + item.total, 0);

  return rows.map((item) => ({
    ...item,
    percentage: total > 0 ? (item.total / total) * 100 : 0,
  }));
}

function buildSupermarketBreakdown(
  transactions: SpendingTransaction[],
  storeNameById: Map<string, string>,
  supermarketNameByStoreId: Map<string, string>,
) {
  const grouped = new Map<
    string,
    {
      supermarketName: string;
      total: number;
      transactionCount: number;
      transactions: Array<{
        spendingTransactionId: string;
        occurredAt: string;
        totalAmount: number;
        storeName: string;
        items: NonNullable<SpendingTransaction['items']>;
      }>;
      percentage: number;
    }
  >();

  for (const transaction of transactions) {
    const supermarketName =
      (transaction.storeId ? supermarketNameByStoreId.get(transaction.storeId) : null) ??
      'Unknown supermarket';
    const storeName =
      (transaction.storeId ? storeNameById.get(transaction.storeId) : null) ?? 'Unknown store';
    const totalAmount = Number(transaction.totalAmount ?? 0);
    const existing = grouped.get(supermarketName);

    const normalizedTransaction = {
      spendingTransactionId: transaction.spendingTransactionId,
      occurredAt: transaction.occurredAt,
      totalAmount,
      storeName,
      items: transaction.items ?? [],
    };

    if (existing) {
      existing.total += totalAmount;
      existing.transactionCount += 1;
      existing.transactions.push(normalizedTransaction);
    } else {
      grouped.set(supermarketName, {
        supermarketName,
        total: totalAmount,
        transactionCount: 1,
        transactions: [normalizedTransaction],
        percentage: 0,
      });
    }
  }

  const rows = Array.from(grouped.values())
    .map((item) => ({
      ...item,
      transactions: item.transactions.sort(
        (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      ),
    }))
    .sort((a, b) => b.total - a.total);

  const grandTotal = rows.reduce((sum, item) => sum + item.total, 0);

  return rows.map((item) => ({
    ...item,
    percentage: grandTotal > 0 ? (item.total / grandTotal) * 100 : 0,
  }));
}

function buildCategoryTransactions(
  transactions: SpendingTransaction[],
  categoryName: string,
  storeNameById: Map<string, string>,
  supermarketNameByStoreId: Map<string, string>,
) {
  return transactions
    .map((transaction) => {
      const items = (transaction.items ?? []).filter(
        (item) => (item.product?.categoryName ?? 'Uncategorized') === categoryName,
      );

      return {
        spendingTransactionId: transaction.spendingTransactionId,
        occurredAt: transaction.occurredAt,
        totalAmount: items.reduce((sum, item) => sum + Number(item.lineTotal ?? 0), 0),
        storeName:
          (transaction.storeId ? storeNameById.get(transaction.storeId) : null) ?? 'Unknown store',
        supermarketName:
          (transaction.storeId ? supermarketNameByStoreId.get(transaction.storeId) : null) ??
          'Unknown supermarket',
        items,
      };
    })
    .filter((transaction) => transaction.items.length > 0)
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
}

function SectionCard({ children }: { children: React.ReactNode }) {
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

function Note({ text }: { text: string | string[] }) {
  const theme = useTheme();
  const lines = Array.isArray(text) ? text : [text];

  return (
    <View style={[styles.note, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.noteAccent, { backgroundColor: theme.colors.primary }]} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        {lines.map((line, i) => (
          <Text key={i} style={[typography.body, { color: theme.colors.textSecondary }]}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

function BottomSheetModalView({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: theme.colors.textTertiary }]} />
          {title || subtitle ? (
            <View style={styles.sheetHeader}>
              {title ? (
                <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>{title}</Text>
              ) : null}
              {subtitle ? (
                <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function EditorMiniField({
  label,
  value,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'numeric' | 'decimal-pad';
}) {
  const theme = useTheme();

  return (
    <View style={styles.editorMiniField}>
      <Text style={[styles.editorMiniLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholderTextColor={theme.colors.textTertiary}
        style={[
          styles.editorMiniInput,
          {
            color: theme.colors.text,
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderLight,
          },
        ]}
      />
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
            <SvgText x={4} y={y + 4} fontSize="11" fill={theme.colors.primary}>
              {formatPrice(label)}
            </SvgText>
            <Line
              x1={CHART_LEFT_GUTTER}
              x2={width - CHART_RIGHT_GUTTER}
              y1={y}
              y2={y}
              stroke={theme.colors.border}
              strokeDasharray="4 6"
            />
          </React.Fragment>
        );
      })}

      {chart.points.length > 1 ? (
        <Path
          d={path}
          fill="none"
          stroke={theme.colors.primaryLight}
          strokeWidth={3}
          strokeLinecap="round"
        />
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
  const [activeTab, setActiveTab] = React.useState<SpendingTab>('analytics');
  const [selectedMonth, setSelectedMonth] = React.useState<string | null>(null);
  const [selectedWeekIndex, setSelectedWeekIndex] = React.useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null);
  const [selectedSupermarketName, setSelectedSupermarketName] = React.useState<string | null>(null);
  const [categorySheetId, setCategorySheetId] = React.useState<string | null>(null);
  const [supermarketSheetName, setSupermarketSheetName] = React.useState<string | null>(null);
  const [editingTransaction, setEditingTransaction] = React.useState<SpendingTransaction | null>(
    null,
  );
  const [editDraft, setEditDraft] = React.useState<SpendingEditDraft | null>(null);

  const queryClient = useQueryClient();
  const monthlyQuery = useMonthlyAnalytics();
  const updateSpending = useUpdateSpending();
  const recommendationsQuery = useRecommendations();
  const generatedAt = recommendationsQuery.data?.generatedAt ?? null;
  const monthly = monthlyQuery.data ?? [];

  React.useEffect(() => {
    if (monthly.length > 0 && !monthly.some((item) => item.month === selectedMonth)) {
      setSelectedMonth(monthly[0].month);
    }
  }, [monthly, selectedMonth]);

  const activeMonth = selectedMonth ?? monthly[0]?.month;
  const range = activeMonth ? monthRange(activeMonth) : undefined;

  const spendingQuery = useSpending({
    page: 1,
    limit: 100,
    startDate: range?.startDate,
    endDate: range?.endDate,
  });
  const storesQuery = useStores({ page: 1, limit: 1000 });
  const supermarketsQuery = useSupermarkets();
  const trendQuery = useSpendingTrends(
    activeMonth
      ? {
          period: 'weekly',
          startDate: range?.startDate,
          endDate: range?.endDate,
        }
      : { period: 'weekly' },
  );

  const monthTransactions = spendingQuery.data?.data ?? [];
  const stores = storesQuery.data?.data ?? [];
  const supermarkets = supermarketsQuery.data?.data ?? [];
  const storeNameById = new Map(stores.map((item) => [item.storeId, item.name]));
  const supermarketNameById = new Map(supermarkets.map((item) => [item.supermarketId, item.name]));
  const supermarketNameByStoreId = new Map(
    stores.map((item) => [
      item.storeId,
      supermarketNameById.get(item.supermarketId) ?? 'Unknown supermarket',
    ]),
  );
  const categories = buildCategoryBreakdown(monthTransactions);
  const supermarketGroups = buildSupermarketBreakdown(
    monthTransactions,
    storeNameById,
    supermarketNameByStoreId,
  );
  const historyTransactions = React.useMemo(
    () =>
      [...monthTransactions].sort(
        (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      ),
    [monthTransactions],
  );
  const historyGroups = React.useMemo(() => {
    const grouped: Array<{ dateKey: string; label: string; transactions: SpendingTransaction[] }> =
      [];

    for (const transaction of historyTransactions) {
      const dateKey = format(new Date(transaction.occurredAt), 'yyyy-MM-dd');
      const existing = grouped[grouped.length - 1];

      if (existing?.dateKey === dateKey) {
        existing.transactions.push(transaction);
        continue;
      }

      grouped.push({
        dateKey,
        label: formatHistoryGroupDate(transaction.occurredAt),
        transactions: [transaction],
      });
    }

    return grouped;
  }, [historyTransactions]);
  const weeklyTrend = [...(trendQuery.data ?? [])].reverse();

  React.useEffect(() => {
    setSelectedWeekIndex(weeklyTrend.length > 0 ? weeklyTrend.length - 1 : 0);
  }, [trendQuery.data, activeMonth]);

  React.useEffect(() => {
    if (
      categories.length > 0 &&
      !categories.some((item) => item.categoryId === selectedCategoryId)
    ) {
      setSelectedCategoryId(categories[0].categoryId);
    }
  }, [categories, selectedCategoryId]);

  React.useEffect(() => {
    if (
      supermarketGroups.length > 0 &&
      !supermarketGroups.some((item) => item.supermarketName === selectedSupermarketName)
    ) {
      setSelectedSupermarketName(supermarketGroups[0].supermarketName);
    }
  }, [supermarketGroups, selectedSupermarketName]);

  React.useEffect(() => {
    if (activeTab !== 'analytics') {
      setCategorySheetId(null);
      setSupermarketSheetName(null);
    }
  }, [activeTab]);

  const isLoading = monthlyQuery.isLoading;
  const monthLabel = activeMonth ? format(monthDate(activeMonth), 'MMM yyyy') : '';

  const categoryInsights = React.useMemo(
    () => generateCategoryInsights(categories, monthLabel),
    [categories, monthLabel],
  );
  const supermarketInsights = React.useMemo(
    () => generateSupermarketInsights(supermarketGroups, monthLabel),
    [supermarketGroups, monthLabel],
  );
  const trendInsights = React.useMemo(
    () => generateTrendInsights(weeklyTrend, monthLabel),
    [weeklyTrend, monthLabel],
  );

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
  const previousMonthLabel = previousMonth
    ? format(monthDate(previousMonth.month), 'MMM yyyy')
    : '';
  const chartWidth = width - spacing['2xl'] * 2 - spacing.lg * 2;
  const topCategory = categories[0];
  const topSupermarket = supermarketGroups[0];
  const peakWeek = weeklyTrend.reduce<SpendingTrend | null>(
    (best, item) => (!best || item.total > best.total ? item : best),
    null,
  );
  const selectedCategory =
    categories.find((item) => item.categoryId === selectedCategoryId) ?? categories[0];
  const selectedSupermarket =
    supermarketGroups.find((item) => item.supermarketName === selectedSupermarketName) ??
    supermarketGroups[0];
  const activeCategorySheet =
    categories.find((item) => item.categoryId === categorySheetId) ?? selectedCategory;
  const activeSupermarketSheet =
    supermarketGroups.find((item) => item.supermarketName === supermarketSheetName) ??
    selectedSupermarket;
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
        percentage: Math.max(
          0,
          100 - top.slice(0, 4).reduce((sum, item) => sum + item.percentage, 0),
        ),
      },
    ];
  })();
  const categoryLoading = spendingQuery.isLoading || spendingQuery.isFetching;
  const trendLoading = trendQuery.isLoading || trendQuery.isFetching;
  const supermarketLoading =
    spendingQuery.isLoading ||
    spendingQuery.isFetching ||
    storesQuery.isLoading ||
    storesQuery.isFetching ||
    supermarketsQuery.isLoading ||
    supermarketsQuery.isFetching;
  const categorySheetTransactions = activeCategorySheet
    ? buildCategoryTransactions(
        monthTransactions,
        activeCategorySheet.categoryName,
        storeNameById,
        supermarketNameByStoreId,
      )
    : [];
  const editItems = editDraft?.items ?? [];
  const editingStoreName = editingTransaction?.storeId
    ? (storeNameById.get(editingTransaction.storeId) ?? 'Unknown store')
    : 'No store';
  const editingSupermarketName = editingTransaction?.storeId
    ? (supermarketNameByStoreId.get(editingTransaction.storeId) ?? 'Unknown supermarket')
    : 'Unknown supermarket';
  const editingSupermarketLogo = getSupermarketImage(editingSupermarketName);

  function openCategorySheet(categoryId: string) {
    setSelectedCategoryId(categoryId);
    setCategorySheetId(categoryId);
  }

  function openSupermarketSheet(supermarketName: string) {
    setSelectedSupermarketName(supermarketName);
    setSupermarketSheetName(supermarketName);
  }

  function openTransactionEditor(transaction: SpendingTransaction) {
    setEditingTransaction(transaction);
    setEditDraft(buildTransactionDraft(transaction));
  }

  function closeTransactionEditor() {
    setEditingTransaction(null);
    setEditDraft(null);
  }

  function updateDraftItem(index: number, field: 'quantity' | 'unitPrice', value: string) {
    setEditDraft((current) => {
      if (!current) return current;
      const items = [...current.items];
      items[index] = { ...items[index], [field]: value };
      return { ...current, items };
    });
  }

  function removeDraftItem(index: number) {
    setEditDraft((current) => {
      if (!current) return current;
      if (current.items.length <= 1) {
        Alert.alert('Need one item', 'A transaction must keep at least one item.');
        return current;
      }
      return {
        ...current,
        items: current.items.filter((_, itemIndex) => itemIndex !== index),
      };
    });
  }

  async function saveTransactionEditor() {
    if (!editingTransaction || !editDraft) return;

    if (!editDraft.occurredAt.trim()) {
      Alert.alert('Missing date', 'Enter a transaction date before saving.');
      return;
    }

    const normalizedItems: CreateSpendingItemInput[] = editDraft.items
      .map((item) => {
        const quantity = Number.parseFloat(item.quantity);
        const unitPrice = Number.parseFloat(item.unitPrice);

        if (
          !Number.isFinite(quantity) ||
          !Number.isFinite(unitPrice) ||
          quantity <= 0 ||
          unitPrice <= 0
        ) {
          return null;
        }

        const lineTotal = roundMoney(quantity * unitPrice);

        const payload: CreateSpendingItemInput = {
          quantity,
          unitPrice,
          lineTotal,
        };
        if (item.productId) {
          payload.productId = item.productId;
        }
        return payload;
      })
      .filter((item): item is CreateSpendingItemInput => item !== null);

    if (normalizedItems.length === 0) {
      Alert.alert('Missing items', 'Keep at least one valid item before saving.');
      return;
    }

    const totalAmount = roundMoney(normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0));

    try {
      await updateSpending.mutateAsync({
        id: editingTransaction.spendingTransactionId,
        data: {
          occurredAt: editDraft.occurredAt,
          totalAmount,
          items: normalizedItems,
        },
      });
      closeTransactionEditor();
    } catch (error: any) {
      Alert.alert('Save failed', error?.message ?? 'Unable to update this transaction.');
    }
  }

  async function refreshAll() {
    await Promise.all([
      monthlyQuery.refetch(),
      spendingQuery.refetch(),
      storesQuery.refetch(),
      supermarketsQuery.refetch(),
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
            spendingQuery.isRefetching ||
            storesQuery.isRefetching ||
            supermarketsQuery.isRefetching ||
            trendQuery.isRefetching
          }
          onRefresh={refreshAll}
          tintColor={theme.colors.primary}
        />
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.monthTabs}
      >
        {visibleMonths.map((item) => {
          const active = item.month === activeMonth;

          return (
            <TouchableOpacity
              key={item.month}
              activeOpacity={0.85}
              onPress={() => setSelectedMonth(item.month)}
              style={styles.monthTab}
            >
              <Text
                style={[
                  styles.monthName,
                  { color: active ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                {format(monthDate(item.month), 'MMM').toUpperCase()}
              </Text>
              <Text
                style={[
                  styles.monthYear,
                  { color: active ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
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

      <View
        style={[
          styles.tabToggleRow,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {TAB_OPTIONS.map((tab) => {
          const active = tab === activeTab;

          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.85}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabToggleButton,
                {
                  backgroundColor: active ? theme.colors.primary : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  typography.bodyMedium,
                  {
                    color: active ? theme.colors.background : theme.colors.textSecondary,
                  },
                ]}
              >
                {tab === 'analytics' ? 'Analytics' : tab === 'history' ? 'History' : 'Suggestions'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'analytics' ? (
        <>
          <SectionCard>
            <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
              Total Spent
            </Text>
            <View style={styles.totalRow}>
              <Text style={[styles.totalValue, { color: theme.colors.text }]}>
                {formatPrice(currentMonth?.total ?? 0)}
              </Text>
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
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Spending by Category
            </Text>

            {categoryLoading ? (
              <View style={styles.sectionLoading}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            ) : pieData.length > 0 ? (
              <>
                <View style={styles.pieWrap}>
                  <Svg width={180} height={180}>
                    {
                      pieData.reduce(
                        (acc, item, index) => {
                          const angle = (item.percentage / 100) * 360;
                          if (angle <= 0) return acc;

                          acc.paths.push(
                            <Path
                              key={item.categoryId}
                              d={pieSlice(90, 90, 72, acc.start, acc.start + angle)}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                              onPress={() => openCategorySheet(item.categoryId)}
                            />,
                          );
                          acc.start += angle;
                          return acc;
                        },
                        { start: 0, paths: [] as React.ReactNode[] },
                      ).paths
                    }
                  </Svg>
                </View>

                <View style={styles.list}>
                  {pieData.map((item, index) => (
                    <TouchableOpacity
                      key={item.categoryId}
                      activeOpacity={0.85}
                      onPress={() => openCategorySheet(item.categoryId)}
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
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] },
                          ]}
                        />
                        <Text style={[typography.body, { color: theme.colors.text }]}>
                          {item.categoryName}
                        </Text>
                      </View>
                      <View style={styles.listRight}>
                        <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                          {formatPrice(item.total)}
                        </Text>
                        <ChevronRight size={16} color={theme.colors.textSecondary} />
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>

                <Note text={categoryInsights} />
              </>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No category data for this month.
              </Text>
            )}
          </SectionCard>

          <SectionCard>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Spending Trend Over Time
            </Text>

            {trendLoading ? (
              <View style={styles.sectionLoading}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            ) : weeklyTrend.length > 0 ? (
              <>
                <TrendChart
                  data={weeklyTrend}
                  selectedIndex={selectedWeekIndex}
                  onSelect={setSelectedWeekIndex}
                  width={chartWidth}
                />

                <Note text={trendInsights} />
              </>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No weekly trend available for this month.
              </Text>
            )}
          </SectionCard>

          <SectionCard>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Spending by Supermarket
            </Text>

            {supermarketLoading ? (
              <View style={styles.sectionLoading}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            ) : supermarketGroups.length > 0 ? (
              <>
                <View style={styles.list}>
                  {supermarketGroups.slice(0, 6).map((item) => {
                    const widthPercent = topSupermarket
                      ? (`${(item.total / topSupermarket.total) * 100}%` as `${number}%`)
                      : ('0%' as const);
                    const isActive = selectedSupermarketName === item.supermarketName;

                    return (
                      <TouchableOpacity
                        key={item.supermarketName}
                        activeOpacity={0.85}
                        onPress={() => openSupermarketSheet(item.supermarketName)}
                        style={[
                          styles.storeRow,
                          {
                            backgroundColor: isActive
                              ? theme.colors.surfaceHover
                              : theme.colors.surface,
                          },
                        ]}
                      >
                        <View style={styles.storeTopRow}>
                          <View style={styles.storeNameWrap}>
                            <Text style={[typography.body, { color: theme.colors.text }]}>
                              {item.supermarketName}
                            </Text>
                          </View>
                          <View style={styles.listRight}>
                            <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                              {formatPrice(item.total)}
                            </Text>
                            <ChevronRight size={16} color={theme.colors.textSecondary} />
                          </View>
                        </View>

                        <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
                          <View
                            style={[
                              styles.trackFill,
                              { backgroundColor: theme.colors.primary, width: widthPercent },
                            ]}
                          />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Note text={supermarketInsights} />
              </>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No supermarket data for this month.
              </Text>
            )}
          </SectionCard>

          <BottomSheetModalView
            visible={Boolean(categorySheetId)}
            title=""
            subtitle=""
            onClose={() => setCategorySheetId(null)}
          >
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
              {activeCategorySheet?.categoryName ?? 'Category'}
            </Text>
            <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
              {activeCategorySheet
                ? `${formatPrice(activeCategorySheet.total)} • ${activeCategorySheet.percentage.toFixed(1)}% of ${monthLabel}`
                : 'No category details available.'}
            </Text>

            {categorySheetTransactions.length > 0 ? (
              <View style={styles.transactionList}>
                {categorySheetTransactions.map((transaction) => (
                  <View
                    key={transaction.spendingTransactionId}
                    style={[styles.transactionCard, { backgroundColor: theme.colors.background }]}
                  >
                    <View style={styles.transactionHeader}>
                      <View style={styles.transactionHeaderText}>
                        <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                          {transaction.supermarketName}
                        </Text>
                        <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                          {transaction.storeName} • {formatDateTime(transaction.occurredAt)}
                        </Text>
                      </View>
                      <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                        {formatPrice(transaction.totalAmount)}
                      </Text>
                    </View>

                    <View style={styles.transactionItems}>
                      {transaction.items.map((spentItem) => (
                        <View key={spentItem.spendingItemId} style={styles.transactionItemRow}>
                          <View style={styles.transactionItemText}>
                            <Text style={[typography.body, { color: theme.colors.text }]}>
                              {spentItem.product?.name ?? 'Item'}
                            </Text>
                            <Text
                              style={[typography.caption, { color: theme.colors.textSecondary }]}
                            >
                              Qty {Number(spentItem.quantity)} x {formatPrice(spentItem.unitPrice)}
                            </Text>
                          </View>
                          <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                            {formatPrice(spentItem.lineTotal)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No purchases in this category for {monthLabel}.
              </Text>
            )}
          </BottomSheetModalView>

          <BottomSheetModalView
            visible={Boolean(supermarketSheetName)}
            title=""
            subtitle=""
            onClose={() => setSupermarketSheetName(null)}
          >
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
              {activeSupermarketSheet?.supermarketName ?? 'Supermarket'}
            </Text>
            <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
              {activeSupermarketSheet
                ? `${formatPrice(activeSupermarketSheet.total)} • ${activeSupermarketSheet.transactionCount} transactions in ${monthLabel}`
                : 'No supermarket details available.'}
            </Text>

            {activeSupermarketSheet?.transactions?.length ? (
              <View style={styles.transactionList}>
                {activeSupermarketSheet.transactions.map((transaction) => (
                  <View
                    key={transaction.spendingTransactionId}
                    style={[styles.transactionCard, { backgroundColor: theme.colors.background }]}
                  >
                    <View style={styles.transactionHeader}>
                      <View style={styles.transactionHeaderText}>
                        <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                          {transaction.storeName}
                        </Text>
                        <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                          {formatDateTime(transaction.occurredAt)}
                        </Text>
                      </View>
                      <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                        {formatPrice(transaction.totalAmount)}
                      </Text>
                    </View>

                    <View style={styles.transactionItems}>
                      {transaction.items.map((spentItem) => (
                        <View key={spentItem.spendingItemId} style={styles.transactionItemRow}>
                          <View style={styles.transactionItemText}>
                            <Text style={[typography.body, { color: theme.colors.text }]}>
                              {spentItem.product?.name ?? 'Item'}
                            </Text>
                            <Text
                              style={[typography.caption, { color: theme.colors.textSecondary }]}
                            >
                              Qty {Number(spentItem.quantity)} x {formatPrice(spentItem.unitPrice)}
                            </Text>
                          </View>
                          <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                            {formatPrice(spentItem.lineTotal)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No purchases at this supermarket for {monthLabel}.
              </Text>
            )}
          </BottomSheetModalView>
        </>
      ) : activeTab === 'history' ? (
        <>
          <SectionCard>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Spending History
            </Text>
            <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
              Tap a record to edit transaction details for {monthLabel}.
            </Text>

            {historyTransactions.length > 0 ? (
              <View style={styles.historyList}>
                {historyGroups.map((group) => (
                  <View key={group.dateKey} style={styles.historyGroup}>
                    <View style={styles.historyGroupHeader}>
                      <Text style={[styles.historyGroupLabel, { color: theme.colors.text }]}>
                        {group.label}
                      </Text>
                      <Text
                        style={[styles.historyGroupCount, { color: theme.colors.textSecondary }]}
                      >
                        {group.transactions.length} record
                        {group.transactions.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View style={styles.historyGroupCards}>
                      {group.transactions.map((transaction) => (
                        <TouchableOpacity
                          key={transaction.spendingTransactionId}
                          activeOpacity={0.92}
                          onPress={() => openTransactionEditor(transaction)}
                        >
                          <Card
                            style={[
                              styles.historyCard,
                              {
                                backgroundColor: theme.colors.background,
                                borderColor: theme.colors.border,
                              },
                            ]}
                          >
                            <View
                              style={[styles.transactionHeader, styles.historyTransactionHeader]}
                            >
                              <View style={styles.historyHeaderLeft}>
                                <View
                                  style={[
                                    styles.historyLogoWrap,
                                    {
                                      backgroundColor: theme.colors.surface,
                                      borderColor: theme.colors.borderLight,
                                    },
                                  ]}
                                >
                                  {getSupermarketImage(
                                    transaction.storeId
                                      ? (supermarketNameByStoreId.get(transaction.storeId) ??
                                          'Unknown supermarket')
                                      : 'Unknown supermarket',
                                  ) ? (
                                    <Image
                                      source={
                                        getSupermarketImage(
                                          transaction.storeId
                                            ? (supermarketNameByStoreId.get(transaction.storeId) ??
                                                'Unknown supermarket')
                                            : 'Unknown supermarket',
                                        )!
                                      }
                                      style={styles.historyLogoImage}
                                      resizeMode="contain"
                                    />
                                  ) : (
                                    <Text
                                      style={[
                                        styles.historyLogoFallback,
                                        { color: theme.colors.primary },
                                      ]}
                                    >
                                      {(transaction.storeId
                                        ? (supermarketNameByStoreId.get(transaction.storeId) ??
                                          'Unknown supermarket')
                                        : 'Unknown supermarket'
                                      )
                                        .charAt(0)
                                        .toUpperCase()}
                                    </Text>
                                  )}
                                </View>
                                <View
                                  style={[
                                    styles.transactionHeaderText,
                                    styles.historyTransactionHeaderText,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      typography.bodySemibold,
                                      styles.historyStoreNameText,
                                      { color: theme.colors.text },
                                    ]}
                                  >
                                    {transaction.storeId
                                      ? (storeNameById.get(transaction.storeId) ?? 'Unknown store')
                                      : 'No store'}
                                  </Text>
                                  <Text
                                    style={[
                                      typography.caption,
                                      styles.historyStoreMetaText,
                                      { color: theme.colors.textSecondary },
                                    ]}
                                  >
                                    {transaction.storeId
                                      ? (supermarketNameByStoreId.get(transaction.storeId) ??
                                        'Unknown supermarket')
                                      : 'Unknown supermarket'}
                                  </Text>
                                  <Text
                                    style={[
                                      typography.caption,
                                      styles.historyMetaText,
                                      { color: theme.colors.textSecondary },
                                    ]}
                                  >
                                    {formatDateTime(transaction.occurredAt)}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                style={[
                                  typography.bodySemibold,
                                  styles.historyAmountText,
                                  { color: theme.colors.text },
                                ]}
                              >
                                {formatPrice(transaction.totalAmount)}
                              </Text>
                            </View>

                            <Text
                              style={[
                                styles.historyMetaText,
                                { color: theme.colors.textSecondary },
                              ]}
                            >
                              {transaction.items?.length ?? 0} item
                              {(transaction.items?.length ?? 0) === 1 ? '' : 's'}
                            </Text>

                            {transaction.items?.length ? (
                              <View style={styles.historyItems}>
                                {transaction.items.slice(0, 2).map((spentItem) => (
                                  <View
                                    key={spentItem.spendingItemId}
                                    style={[
                                      styles.historyItemRow,
                                      {
                                        borderColor: theme.colors.borderLight,
                                      },
                                    ]}
                                  >
                                    <View
                                      style={[
                                        styles.historyProductThumb,
                                        {
                                          backgroundColor: theme.colors.surface,
                                          borderColor: theme.colors.borderLight,
                                        },
                                      ]}
                                    >
                                      {resolveImageUri(spentItem.product?.imageUrl) ? (
                                        <Image
                                          source={{
                                            uri: resolveImageUri(spentItem.product?.imageUrl)!,
                                          }}
                                          style={styles.historyProductThumbImage}
                                          resizeMode="cover"
                                        />
                                      ) : (
                                        <Text
                                          style={[
                                            styles.historyProductFallback,
                                            { color: theme.colors.textSecondary },
                                          ]}
                                        >
                                          {(spentItem.product?.name ?? 'Item')
                                            .charAt(0)
                                            .toUpperCase()}
                                        </Text>
                                      )}
                                    </View>
                                    <View
                                      style={[styles.transactionItemText, styles.historyItemText]}
                                    >
                                      <Text
                                        style={[
                                          typography.body,
                                          styles.historyItemNameText,
                                          { color: theme.colors.text },
                                        ]}
                                      >
                                        {spentItem.product?.name ?? 'Item'}
                                      </Text>
                                      <Text
                                        style={[
                                          typography.caption,
                                          styles.historyItemMetaText,
                                          { color: theme.colors.textSecondary },
                                        ]}
                                      >
                                        Qty {Number(spentItem.quantity)} x{' '}
                                        {formatPrice(spentItem.unitPrice)}
                                      </Text>
                                    </View>
                                    <Text
                                      style={[
                                        typography.bodySemibold,
                                        styles.historyItemValueText,
                                        { color: theme.colors.text },
                                      ]}
                                    >
                                      {formatPrice(spentItem.lineTotal)}
                                    </Text>
                                  </View>
                                ))}
                                {transaction.items.length > 3 ? (
                                  <Text
                                    style={[
                                      typography.caption,
                                      styles.historyOverflowText,
                                      { color: theme.colors.textSecondary },
                                    ]}
                                  >
                                    +{transaction.items.length - 2} more item
                                    {transaction.items.length - 2 === 1 ? '' : 's'}
                                  </Text>
                                ) : null}
                              </View>
                            ) : null}
                          </Card>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                No spending history for this month yet.
              </Text>
            )}
          </SectionCard>

          <Modal
            visible={Boolean(editingTransaction)}
            transparent
            animationType="slide"
            onRequestClose={closeTransactionEditor}
          >
            <View style={styles.modalRoot}>
              <Pressable style={styles.modalBackdrop} onPress={closeTransactionEditor} />
              <KeyboardAvoidingView
                style={styles.editorKeyboard}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
                <View
                  style={[
                    styles.editorSheet,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View
                    style={[styles.sheetHandle, { backgroundColor: theme.colors.textTertiary }]}
                  />
                  <ScrollView
                    contentContainerStyle={styles.editorContent}
                    showsVerticalScrollIndicator={false}
                  >
                    <View style={styles.editorHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
                          Edit record
                        </Text>
                        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                          Update the date, quantities, and prices for this transaction.
                        </Text>
                      </View>
                      <Button
                        title="Close"
                        variant="ghost"
                        size="sm"
                        onPress={closeTransactionEditor}
                      />
                    </View>

                    <View
                      style={[
                        styles.editorStoreCard,
                        {
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.editorStoreLogoWrap,
                          {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.borderLight,
                          },
                        ]}
                      >
                        {editingSupermarketLogo ? (
                          <Image
                            source={editingSupermarketLogo}
                            style={styles.editorStoreLogoImage}
                            resizeMode="contain"
                          />
                        ) : (
                          <Text
                            style={[
                              styles.editorStoreLogoFallback,
                              { color: theme.colors.primary },
                            ]}
                          >
                            {editingSupermarketName.charAt(0).toUpperCase()}
                          </Text>
                        )}
                      </View>
                      <View style={styles.editorStoreCopy}>
                        <Text style={[styles.editorStoreName, { color: theme.colors.text }]}>
                          {editingStoreName}
                        </Text>
                        <Text
                          style={[styles.editorStoreMeta, { color: theme.colors.textSecondary }]}
                        >
                          {editingSupermarketName}
                        </Text>
                      </View>
                    </View>
                    <Input
                      label="Date"
                      value={editDraft?.occurredAt ?? ''}
                      onChangeText={(value) =>
                        setEditDraft((current) =>
                          current ? { ...current, occurredAt: value } : current,
                        )
                      }
                      placeholder="YYYY-MM-DD"
                    />

                    {editItems.length ? (
                      <View style={styles.editorItemsSection}>
                        <Text style={[styles.editorLabel, { color: theme.colors.textSecondary }]}>
                          Items
                        </Text>
                        <View style={styles.editorItemsList}>
                          {editItems.map((item, index) => {
                            const lineTotal = calculateDraftItemTotal(
                              item.quantity,
                              item.unitPrice,
                            );

                            return (
                              <View
                                key={item.spendingItemId}
                                style={[
                                  styles.editorItemRow,
                                  {
                                    backgroundColor: theme.colors.background,
                                    borderColor: theme.colors.border,
                                  },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.editorItemImageWrap,
                                    {
                                      backgroundColor: theme.colors.surface,
                                      borderColor: theme.colors.borderLight,
                                    },
                                  ]}
                                >
                                  {item.productImageUrl ? (
                                    <Image
                                      source={{ uri: item.productImageUrl }}
                                      style={styles.editorItemImage}
                                      resizeMode="cover"
                                    />
                                  ) : (
                                    <Text
                                      style={[
                                        styles.editorItemImageFallback,
                                        { color: theme.colors.textSecondary },
                                      ]}
                                    >
                                      {item.productName.charAt(0).toUpperCase()}
                                    </Text>
                                  )}
                                </View>
                                <View style={styles.editorItemBody}>
                                  <View style={styles.editorItemTopRow}>
                                    <View style={styles.editorItemTitleWrap}>
                                      <Text
                                        style={[
                                          styles.editorItemNameText,
                                          { color: theme.colors.text },
                                        ]}
                                        numberOfLines={2}
                                      >
                                        {item.productName}
                                      </Text>
                                      <Text
                                        style={[
                                          styles.editorItemTotalText,
                                          { color: theme.colors.textSecondary },
                                        ]}
                                      >
                                        Total {formatPrice(lineTotal)}
                                      </Text>
                                    </View>
                                    <Button
                                      title="Remove"
                                      variant="ghost"
                                      size="sm"
                                      onPress={() => removeDraftItem(index)}
                                      style={styles.editorItemRemoveButton}
                                      textStyle={{
                                        ...styles.editorItemRemoveText,
                                        color: theme.colors.destructive,
                                      }}
                                    />
                                  </View>
                                  <View style={styles.editorMiniFieldRow}>
                                    <EditorMiniField
                                      label="Qty"
                                      value={item.quantity}
                                      onChangeText={(value) =>
                                        updateDraftItem(index, 'quantity', value)
                                      }
                                      keyboardType="numeric"
                                    />
                                    <EditorMiniField
                                      label="Unit price"
                                      value={item.unitPrice}
                                      onChangeText={(value) =>
                                        updateDraftItem(index, 'unitPrice', value)
                                      }
                                      keyboardType="decimal-pad"
                                    />
                                  </View>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.editorFooter}>
                      <View
                        style={[styles.editorTotalRow, { borderTopColor: theme.colors.border }]}
                      >
                        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                          Calculated total
                        </Text>
                        <Text style={[typography.h3, { color: theme.colors.text }]}>
                          {formatPrice(
                            editItems.reduce(
                              (sum, item) =>
                                sum + calculateDraftItemTotal(item.quantity, item.unitPrice),
                              0,
                            ),
                          )}
                        </Text>
                      </View>
                      <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
                        Save the edited item quantities and prices back into the transaction.
                      </Text>
                      <Button
                        title="Update transaction"
                        onPress={saveTransactionEditor}
                        loading={updateSpending.isPending}
                        fullWidth
                      />
                    </View>
                  </ScrollView>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>
        </>
      ) : (
        <>
          {recommendationsQuery.isLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : (
            (() => {
              const savingsSuggestions = (recommendationsQuery.data?.recommendations ?? []).filter(
                (r) => (SAVINGS_RECOMMENDATION_TYPES as readonly string[]).includes(r.type),
              );
              return savingsSuggestions.length === 0 ? (
                <SectionCard>
                  <EmptyState
                    icon={<Lightbulb size={36} color={theme.colors.primary} />}
                    title="No suggestions yet"
                    description="Add more spending records and we'll suggest ways to save more."
                  />
                </SectionCard>
              ) : (
                <>
                  <View style={styles.tipsHeader}>
                    <Lightbulb size={18} color={theme.colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                        {savingsSuggestions.length} personalised suggestion
                        {savingsSuggestions.length === 1 ? '' : 's'} based on your spending
                      </Text>
                      {generatedAt && (
                        <Text style={[typography.caption, { color: theme.colors.textSecondary, fontSize: 11, marginTop: 2 }]}>
                          Updated {formatDate(generatedAt)}
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={() => queryClient.invalidateQueries({ queryKey: ['spending', 'recommendations'] })}
                      disabled={recommendationsQuery.isFetching}
                      style={{ padding: spacing.xs }}
                    >
                      <RefreshCw
                        size={16}
                        color={theme.colors.textSecondary}
                        style={recommendationsQuery.isFetching ? { opacity: 0.4 } : undefined}
                      />
                    </TouchableOpacity>
                  </View>
                  {savingsSuggestions.map((rec, index) => (
                    <RecommendationCard key={`${rec.type}-${index}`} recommendation={rec} />
                  ))}
                </>
              );
            })()
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing['2xl'], gap: spacing.lg, paddingBottom: spacing['4xl'] },
  tipsHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  monthTabs: { gap: spacing.lg, paddingBottom: spacing.xs },
  monthTab: { alignItems: 'flex-start', gap: 2 },
  monthName: { fontSize: 22, lineHeight: 26, fontWeight: '700' },
  monthYear: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  monthUnderline: { width: 34, height: 3, borderRadius: radius.full, marginTop: spacing.xs },
  tabToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.full,
  },
  tabToggleButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  sectionLoading: { paddingVertical: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  storeRow: { borderRadius: 16, padding: spacing.sm, gap: spacing.sm },
  storeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  storeNameWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  track: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: radius.full },
  transactionList: { gap: spacing.sm, marginTop: spacing.sm },
  transactionCard: { borderRadius: 14, padding: spacing.sm, gap: spacing.sm },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  transactionHeaderText: { flex: 1, gap: 2 },
  transactionItems: { gap: spacing.xs },
  transactionItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  transactionItemText: { flex: 1, gap: 2 },
  historyList: { gap: spacing.lg, marginTop: spacing.md },
  historyGroup: { gap: spacing.sm },
  historyGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  historyGroupLabel: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  historyGroupCount: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  historyGroupCards: { gap: spacing.md },
  historyCard: { borderRadius: 18, padding: spacing.md, gap: spacing.sm, borderWidth: 1 },
  historyTransactionHeader: { alignItems: 'flex-start', gap: spacing.md },
  historyHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  historyLogoWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  historyLogoImage: { width: '82%', height: '82%' },
  historyLogoFallback: { fontSize: 18, lineHeight: 22, fontWeight: '700' },
  historyTransactionHeaderText: { gap: 3 },
  historyStoreNameText: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  historyStoreMetaText: { lineHeight: 18, fontWeight: '500' },
  historyAmountText: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  historyMetaText: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  historyItems: {
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  historyItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingVertical: 1,
  },
  historyProductThumb: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  historyProductThumbImage: { width: '100%', height: '100%' },
  historyProductFallback: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  historyItemText: { gap: 1 },
  historyItemNameText: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  historyItemMetaText: { fontSize: 11, lineHeight: 15 },
  historyItemValueText: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  historyOverflowText: { fontSize: 11, lineHeight: 15, fontWeight: '500', marginTop: 2 },
  editorKeyboard: { flex: 1, justifyContent: 'flex-end' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15, 23, 42, 0.35)' },
  editorSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetContainer: {
    maxHeight: '86%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  editorContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing['4xl'] },
  editorHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  editorStoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    padding: spacing.md,
  },
  editorStoreLogoWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  editorStoreLogoImage: { width: '82%', height: '82%' },
  editorStoreLogoFallback: { fontSize: 18, lineHeight: 22, fontWeight: '700' },
  editorStoreCopy: { flex: 1, gap: 2 },
  editorStoreName: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  editorStoreMeta: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  editorFieldRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  editorSourceSection: { gap: spacing.sm },
  editorLabel: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  editorSourceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: 18,
  },
  editorSourceChip: {
    flexGrow: 1,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  editorItemsSection: { gap: spacing.sm },
  editorItemsList: { gap: spacing.xs },
  editorItemBody: { flex: 1, gap: spacing.xs },
  editorItemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  editorItemTitleWrap: { flex: 1, gap: 2 },
  editorItemNameText: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  editorItemTotalText: { fontSize: 11, lineHeight: 15, fontWeight: '500' },
  editorMiniFieldRow: { flexDirection: 'row', gap: spacing.sm },
  editorMiniField: { flex: 1, gap: 4 },
  editorMiniLabel: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  editorMiniInput: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
    lineHeight: 18,
  },
  editorItemFieldRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  editorItemImageWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editorItemImage: { width: '100%', height: '100%' },
  editorItemImageFallback: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  editorItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  editorItemRemoveButton: { minHeight: 28, height: 28, paddingHorizontal: 0 },
  editorItemRemoveText: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  editorTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  editorFooter: { gap: spacing.sm },
  sheetHeader: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.xs },
  sheetContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing['4xl'] },
  sheetTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
});
