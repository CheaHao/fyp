import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Image,
} from 'react-native';
import Svg, { Polyline, Line, Circle, Text as SvgText } from 'react-native-svg';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Package, TrendingDown, TrendingUp, Store, BarChart3 } from 'lucide-react-native';
import { subDays, format } from 'date-fns';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useProduct } from '@/hooks/use-products';
import { useCurrentPrices, usePriceHistories, useLatestPrediction } from '@/hooks/use-pricing';
import { useProductListings } from '@/hooks/use-retailers';
import { useCategories } from '@/hooks/use-categories';
import { Card, Badge, PriceText, EmptyState, Button } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_PADDING = 40;
const CHART_WIDTH = SCREEN_WIDTH - spacing['2xl'] * 2 - spacing.lg * 2;
const CHART_HEIGHT = 180;

// ── Simple SVG Line Chart ──────────────────────────────────────────────────

function PriceLineChart({
  data,
  theme: t,
}: {
  data: { date: string; price: number }[];
  theme: ReturnType<typeof useTheme>;
}) {
  if (data.length < 2) return null;

  const prices = data.map((d) => d.price);
  const minY = Math.min(...prices);
  const maxY = Math.max(...prices);
  const yRange = maxY - minY || 1;

  const padLeft = CHART_PADDING;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 28;
  const plotW = CHART_WIDTH - padLeft - padRight;
  const plotH = CHART_HEIGHT - padTop - padBottom;

  const points = data.map((d, i) => {
    const x = padLeft + (i / (data.length - 1)) * plotW;
    const y = padTop + plotH - ((d.price - minY) / yRange) * plotH;
    return { x, y, date: d.date, price: d.price };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  // Y-axis labels
  const yLabels = [minY, (minY + maxY) / 2, maxY];

  // X-axis labels (first, middle, last) – deduplicated
  const xIndices = [...new Set([0, Math.floor(data.length / 2), data.length - 1])];

  return (
    <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
      {/* Horizontal grid lines */}
      {yLabels.map((val, i) => {
        const y = padTop + plotH - ((val - minY) / yRange) * plotH;
        return (
          <React.Fragment key={`grid-${i}`}>
            <Line
              x1={padLeft}
              y1={y}
              x2={padLeft + plotW}
              y2={y}
              stroke={t.colors.border}
              strokeWidth={0.5}
              strokeDasharray="4,4"
            />
            <SvgText
              x={padLeft - 6}
              y={y + 4}
              textAnchor="end"
              fontSize={10}
              fill={t.colors.textTertiary}
            >
              {val.toFixed(2)}
            </SvgText>
          </React.Fragment>
        );
      })}

      {/* X-axis labels */}
      {xIndices.map((idx) => {
        const pt = points[idx];
        return (
          <SvgText
            key={`x-${idx}`}
            x={pt.x}
            y={CHART_HEIGHT - 4}
            textAnchor="middle"
            fontSize={10}
            fill={t.colors.textTertiary}
          >
            {format(new Date(data[idx].date), 'd MMM')}
          </SvgText>
        );
      })}

      {/* Line */}
      <Polyline
        points={polylinePoints}
        fill="none"
        stroke={t.colors.primary}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* End-point dot */}
      <Circle
        cx={points[points.length - 1].x}
        cy={points[points.length - 1].y}
        r={4}
        fill={t.colors.primary}
      />
    </Svg>
  );
}

// ── Product Detail Screen ──────────────────────────────────────────────────

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data: productData, isLoading: productLoading } = useProduct(id);
  const { data: pricesData, isLoading: pricesLoading } = useCurrentPrices({
    productId: id,
    limit: 50,
  });
  const { data: predictionData } = useLatestPrediction(id);
  const { data: listingsRes } = useProductListings({ productId: id, limit: 50 });
  const { data: categoriesRes } = useCategories();

  const product = productData;
  const prices = pricesData?.data ?? [];
  const prediction = predictionData;
  const listings = listingsRes?.data ?? [];

  const categoryName = useMemo(() => {
    if (!product?.categoryId || !categoriesRes?.data) return null;
    return (
      categoriesRes.data.find((c) => c.categoryId === product.categoryId)?.categoryName ?? null
    );
  }, [product?.categoryId, categoriesRes?.data]);

  // Fetch price history for the first listing (last 30 days)
  const firstListingId = listings[0]?.productListingId;
  const thirtyDaysAgo = useMemo(() => subDays(new Date(), 30).toISOString().split('T')[0], []);
  const { data: historyRes } = usePriceHistories({
    productListingId: firstListingId,
    startDate: thirtyDaysAgo,
    limit: 100,
  });

  const chartData = useMemo(() => {
    const raw = historyRes?.data ?? [];
    return raw
      .map((h) => ({ date: h.observedAt, price: parseFloat(h.price) }))
      .filter((d) => !isNaN(d.price))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [historyRes?.data]);

  const historyHigh = chartData.length > 0 ? Math.max(...chartData.map((d) => d.price)) : null;
  const historyLow = chartData.length > 0 ? Math.min(...chartData.map((d) => d.price)) : null;

  if (productLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!product) {
    return <EmptyState title="Product Not Found" description="This product doesn't exist" />;
  }

  const minPrice = prices.length > 0 ? Math.min(...prices.map((p) => parseFloat(p.price))) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices.map((p) => parseFloat(p.price))) : null;

  return (
    <>
      <Stack.Screen options={{ title: product.name }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* ── 1. Product Info ─────────────────────────────────────── */}
        <Card style={styles.infoCard}>
          {/* Big product image */}
          <View style={[styles.imageContainer, { backgroundColor: theme.colors.surface }]}>
            {product.imageUrl ? (
              <Image
                source={{ uri: product.imageUrl }}
                style={styles.productImage}
                resizeMode="contain"
              />
            ) : (
              <Package size={64} color={theme.colors.primary + '40'} />
            )}
          </View>

          {/* Name & category */}
          <Text style={[typography.h2, { color: theme.colors.text, marginTop: spacing.lg }]}>
            {product.name}
          </Text>
          {(categoryName || product.brand) && (
            <Text
              style={[
                typography.body,
                { color: theme.colors.textSecondary, marginTop: spacing.xs },
              ]}
            >
              {[categoryName, product.brand].filter(Boolean).join(' · ')}
            </Text>
          )}

          {/* Badges */}
          <View style={styles.badges}>
            {product.unitLabel && <Badge label={product.unitLabel} />}
            {product.unitSize && <Badge label={product.unitSize} />}
          </View>

          {/* Current price range */}
          {minPrice != null && (
            <View style={styles.currentPriceBlock}>
              <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
                Current Price Range
              </Text>
              <View style={styles.priceRange}>
                <PriceText amount={minPrice} size="lg" />
                {maxPrice != null && maxPrice !== minPrice && (
                  <>
                    <Text
                      style={[
                        typography.body,
                        { color: theme.colors.textTertiary, marginHorizontal: spacing.sm },
                      ]}
                    >
                      –
                    </Text>
                    <PriceText amount={maxPrice} size="lg" />
                  </>
                )}
              </View>
              <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
                Across {prices.length} {prices.length === 1 ? 'store' : 'stores'}
              </Text>
            </View>
          )}
        </Card>

        {/* ── 2. Price History (30 days) ──────────────────────────── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <BarChart3 size={18} color={theme.colors.primary} />
            <Text style={[typography.h3, { color: theme.colors.text }]}>Price History</Text>
          </View>
          <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
            Last 30 days
          </Text>

          {/* High / Low stats */}
          {historyHigh != null && historyLow != null && (
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Highest
                </Text>
                <Text style={[typography.bodySemibold, { color: theme.colors.priceUp }]}>
                  {formatPrice(historyHigh)}
                </Text>
              </View>
              <View style={[styles.statBox, { alignItems: 'flex-end' }]}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Lowest
                </Text>
                <Text style={[typography.bodySemibold, { color: theme.colors.priceDown }]}>
                  {formatPrice(historyLow)}
                </Text>
              </View>
            </View>
          )}

          {/* Line chart */}
          {chartData.length >= 2 ? (
            <View style={styles.chartContainer}>
              <PriceLineChart data={chartData} theme={theme} />
            </View>
          ) : (
            <Text
              style={[
                typography.body,
                { color: theme.colors.textTertiary, marginTop: spacing.md, textAlign: 'center' },
              ]}
            >
              Not enough data to display chart
            </Text>
          )}
        </Card>

        {/* ── 3. Price Prediction ─────────────────────────────────── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            {prediction && parseFloat(prediction.pctChange) < 0 ? (
              <TrendingDown size={18} color={theme.colors.priceDown} />
            ) : (
              <TrendingUp
                size={18}
                color={prediction ? theme.colors.priceUp : theme.colors.textTertiary}
              />
            )}
            <Text style={[typography.h3, { color: theme.colors.text }]}>Price Forecast</Text>
          </View>

          {prediction ? (
            <>
              <View style={styles.forecastRow}>
                <View style={styles.forecastItem}>
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Predicted Price
                  </Text>
                  <Text style={[typography.price, { color: theme.colors.text }]}>
                    {formatPrice(prediction.yhat)}
                  </Text>
                </View>
                <View style={[styles.forecastItem, { alignItems: 'flex-end' }]}>
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Change
                  </Text>
                  <Text
                    style={[
                      typography.price,
                      {
                        color:
                          parseFloat(prediction.pctChange) < 0
                            ? theme.colors.priceDown
                            : theme.colors.priceUp,
                      },
                    ]}
                  >
                    {parseFloat(prediction.pctChange) > 0 ? '+' : ''}
                    {parseFloat(prediction.pctChange).toFixed(1)}%
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.textTertiary, marginTop: spacing.sm },
                ]}
              >
                Expected to{' '}
                <Text
                  style={{
                    fontWeight: '600',
                    color:
                      parseFloat(prediction.pctChange) < 0
                        ? theme.colors.priceDown
                        : theme.colors.priceUp,
                  }}
                >
                  {parseFloat(prediction.pctChange) < 0 ? 'decrease' : 'increase'}
                </Text>{' '}
                by {formatDate(prediction.targetDate)}
              </Text>
            </>
          ) : (
            <Text
              style={[
                typography.body,
                { color: theme.colors.textTertiary, textAlign: 'center', marginTop: spacing.md },
              ]}
            >
              No forecast available yet
            </Text>
          )}
        </Card>

        {/* ── 4. Store Prices ─────────────────────────────────────── */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Store size={18} color={theme.colors.primary} />
            <Text style={[typography.h3, { color: theme.colors.text }]}>Store Prices</Text>
          </View>

          {pricesLoading ? (
            <ActivityIndicator
              color={theme.colors.primary}
              style={{ marginVertical: spacing.lg }}
            />
          ) : prices.length === 0 ? (
            <Text
              style={[
                typography.body,
                {
                  color: theme.colors.textTertiary,
                  textAlign: 'center',
                  marginVertical: spacing.lg,
                },
              ]}
            >
              No current prices available
            </Text>
          ) : (
            prices.map((p, idx) => (
              <View
                key={p.currentPriceId}
                style={[
                  styles.storeRow,
                  idx < prices.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.borderLight,
                  },
                ]}
              >
                <View style={styles.storeInfo}>
                  <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                    {p.supermarketName ?? 'Store'}
                  </Text>
                </View>
                <PriceText amount={parseFloat(p.price)} size="sm" />
              </View>
            ))
          )}
        </Card>

        {/* ── 5. Action Buttons ───────────────────────────────────── */}
        <View style={styles.bottomButtons}>
          <Button
            title="Set Price Alert"
            variant="outline"
            onPress={() => router.push({ pathname: '/alerts/create', params: { productId: id } })}
            style={styles.bottomBtn}
          />
          <Button
            title="Add to Cart"
            variant="primary"
            onPress={() => router.push({ pathname: '/cart/add', params: { productId: id } })}
            style={styles.bottomBtn}
          />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },

  /* Product Info */
  infoCard: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  imageContainer: {
    width: '100%',
    height: 200,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  productImage: {
    width: '80%',
    height: '80%',
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  currentPriceBlock: {
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    width: '100%',
  },
  priceRange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
  },

  /* Sections */
  sectionCard: {
    padding: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },

  /* Price History */
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  statBox: {
    gap: 2,
  },
  chartContainer: {
    marginTop: spacing.md,
    alignItems: 'center',
  },

  /* Prediction */
  forecastRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  forecastItem: {
    gap: 2,
  },

  /* Store Prices */
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  storeInfo: {
    flex: 1,
  },

  /* Action Buttons */
  bottomButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  bottomBtn: {
    flex: 1,
  },
});
