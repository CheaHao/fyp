import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import * as Location from 'expo-location';
import Svg, { Polyline, Line, Circle, Text as SvgText } from 'react-native-svg';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Package,
  TrendingDown,
  TrendingUp,
  Minus,
  Store,
  BarChart3,
  ChevronDown,
  ChevronUp,
  MapPin,
  Info,
} from 'lucide-react-native';
import { subDays, format } from 'date-fns';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useProduct } from '@/hooks/use-products';
import { useCurrentPrices, useDailyPriceHistory, usePricePredictions } from '@/hooks/use-pricing';
import { useProductListings, useStores } from '@/hooks/use-retailers';
import { useCategories } from '@/hooks/use-categories';
import { Card, PriceText, EmptyState, Button } from '@/components/ui';
import {
  calculateDistanceKm,
  formatPrice,
  formatDate,
  formatDistanceKm,
  resolveImageUri,
} from '@/lib/utils';
import { useEnsureCart, useAddCartItem } from '@/hooks/use-carts';
import { getDemoProductData } from '@/lib/demo-data';
import type { CurrentPrice, Store as RetailStore } from '@/types';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_PADDING = 40;
const CHART_WIDTH = SCREEN_WIDTH - spacing['2xl'] * 2 - spacing.lg * 2;
const CHART_HEIGHT = 180;
const NEARBY_STORE_RADIUS_KM = 15;

type NearbyStore = RetailStore & {
  distanceKm: number;
};

type SupermarketPriceGroup = {
  groupId: string;
  supermarketId: string | null;
  supermarketName: string;
  prices: CurrentPrice[];
  lowestPrice: number | null;
  nearbyStores: NearbyStore[];
};

function PriceLineChart({
  data,
  theme: t,
}: {
  data: { date: string; price: number }[];
  theme: ReturnType<typeof useTheme>;
}) {
  if (data.length === 0) return null;

  // For a single point, duplicate it so the line renders across the full width
  const chartPoints = data.length === 1
    ? [{ date: data[0].date, price: data[0].price }, { date: data[0].date, price: data[0].price }]
    : data;

  const prices = chartPoints.map((d) => d.price);
  const minY = Math.min(...prices);
  const maxY = Math.max(...prices);
  const yRange = maxY - minY || 1;

  const padLeft = CHART_PADDING;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 28;
  const plotW = CHART_WIDTH - padLeft - padRight;
  const plotH = CHART_HEIGHT - padTop - padBottom;

  const points = chartPoints.map((d, i) => {
    const x = padLeft + (i / Math.max(chartPoints.length - 1, 1)) * plotW;
    const y = padTop + plotH - ((d.price - minY) / yRange) * plotH;
    return { x, y, date: d.date, price: d.price };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const yLabels = [minY, (minY + maxY) / 2, maxY];
  const tickCount = Math.min(5, data.length);
  const xIndices = tickCount <= 1
    ? [0]
    : [
        ...new Set(
          Array.from({ length: tickCount }, (_, i) =>
            Math.round((i / (tickCount - 1)) * (data.length - 1)),
          ),
        ),
      ];

  return (
    <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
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

      <Polyline
        points={polylinePoints}
        fill="none"
        stroke={t.colors.primary}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      <Circle
        cx={points[points.length - 1].x}
        cy={points[points.length - 1].y}
        r={4}
        fill={t.colors.primary}
      />
    </Svg>
  );
}

function AddToCartButton({ productId }: { productId: string }) {
  const theme = useTheme();
  const router = useRouter();
  const ensureCart = useEnsureCart();
  const addItem = useAddCartItem();
  const isAdding = ensureCart.isPending || addItem.isPending;

  const handleAdd = async () => {
    try {
      const cart = await ensureCart.mutateAsync();
      await addItem.mutateAsync({ cartId: cart.cartId, productId, quantity: 1 });
      Alert.alert('Added to Cart', 'Product has been added to your cart.', [
        { text: 'Keep Browsing', onPress: () => {} },
        { text: 'View Cart', onPress: () => router.push('/(tabs)/carts') },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to add item to cart');
    }
  };

  return (
    <Button
      title={isAdding ? 'Adding…' : 'Add to Cart'}
      variant="primary"
      size="lg"
      onPress={handleAdd}
      loading={isAdding}
      style={styles.bottomBtn}
    />
  );
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(false);
  const [locationReady, setLocationReady] = useState(false);
  const [expandedSupermarkets, setExpandedSupermarkets] = useState<string[]>([]);
  const [productImgError, setProductImgError] = useState(false);

  const { data: productData, isLoading: productLoading } = useProduct(id);
  const { data: pricesData, isLoading: pricesLoading } = useCurrentPrices({
    productId: id,
    limit: 50,
  });
  const { data: predictionsData } = usePricePredictions(id);
  const { data: listingsRes } = useProductListings({ productId: id, limit: 50 });
  const { data: storesRes, isLoading: storesLoading } = useStores({ page: 1, limit: 1000 });
  const { data: categoriesRes } = useCategories();

  const product = productData;
  const prices = pricesData?.data ?? [];
  // Hardcoded demo fallback for products without scraped history / forecast yet.
  const demoData = getDemoProductData(id);
  const allPredictions = predictionsData?.data ?? [];
  // Deduplicate by horizonDays — keep the most recent prediction per horizon.
  // The API returns rows ordered by predicted_at DESC, so first seen wins.
  const apiPredictions = Array.from(
    allPredictions
      .reduce((map, p) => {
        if (!map.has(p.horizonDays)) map.set(p.horizonDays, p);
        return map;
      }, new Map<number, (typeof allPredictions)[0]>())
      .values(),
  );
  // For products with a hardcoded demo forecast, always use it (overrides the
  // API, which may carry stale/unreasonable values). Otherwise use the API data.
  const predictions = demoData ? demoData.predictions : apiPredictions;
  const listings = listingsRes?.data ?? [];
  const stores = storesRes?.data ?? [];

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;

        if (permission.status !== 'granted') {
          setLocationDenied(true);
          setLocationReady(true);
          return;
        }

        const position = await Location.getCurrentPositionAsync({});
        if (!active) return;

        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationDenied(false);
        setLocationReady(true);
      } catch {
        if (!active) return;
        setLocationDenied(true);
        setLocationReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const categoryName = useMemo(() => {
    if (!product?.categoryId || !categoriesRes?.data) return null;
    return (
      categoriesRes.data.find((c) => c.categoryId === product.categoryId)?.categoryName ?? null
    );
  }, [product?.categoryId, categoriesRes?.data]);

  const listingsById = useMemo(
    () => new Map(listings.map((listing) => [listing.productListingId, listing])),
    [listings],
  );

  const supermarketPriceGroups = useMemo<SupermarketPriceGroup[]>(() => {
    const groups = new Map<string, SupermarketPriceGroup>();

    for (const price of prices) {
      const listing = listingsById.get(price.productListingId);
      const supermarketId = listing?.supermarketId ?? null;
      const supermarketName = price.supermarketName?.trim() || 'Supermarket';
      const groupId = supermarketId ?? `unknown:${supermarketName}`;
      const parsedPrice = Number.parseFloat(price.price);
      const normalizedPrice = Number.isFinite(parsedPrice) ? parsedPrice : null;
      const existing = groups.get(groupId);

      if (existing) {
        existing.prices.push(price);
        if (
          normalizedPrice != null &&
          (existing.lowestPrice == null || normalizedPrice < existing.lowestPrice)
        ) {
          existing.lowestPrice = normalizedPrice;
        }
        continue;
      }

      groups.set(groupId, {
        groupId,
        supermarketId,
        supermarketName,
        prices: [price],
        lowestPrice: normalizedPrice,
        nearbyStores: [],
      });
    }

    if (userLocation) {
      for (const group of groups.values()) {
        if (!group.supermarketId) continue;

        group.nearbyStores = stores
          .filter(
            (store) =>
              store.supermarketId === group.supermarketId && store.lat != null && store.lon != null,
          )
          .map((store) => ({
            ...store,
            distanceKm: calculateDistanceKm(userLocation, {
              latitude: store.lat!,
              longitude: store.lon!,
            }),
          }))
          .filter((store) => store.distanceKm <= NEARBY_STORE_RADIUS_KM)
          .sort((a, b) => a.distanceKm - b.distanceKm);
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (a.lowestPrice != null && b.lowestPrice != null && a.lowestPrice !== b.lowestPrice) {
        return a.lowestPrice - b.lowestPrice;
      }
      if (a.lowestPrice != null && b.lowestPrice == null) return -1;
      if (a.lowestPrice == null && b.lowestPrice != null) return 1;
      return a.supermarketName.localeCompare(b.supermarketName);
    });
  }, [listingsById, prices, stores, userLocation]);

  const supermarketCount = supermarketPriceGroups.length;
  const supermarketGroupIds = useMemo(
    () => new Set(supermarketPriceGroups.map((group) => group.groupId)),
    [supermarketPriceGroups],
  );

  useEffect(() => {
    setExpandedSupermarkets((current) => {
      const next = current.filter((groupId) => supermarketGroupIds.has(groupId));
      const unchanged =
        next.length === current.length &&
        next.every((groupId, index) => groupId === current[index]);
      return unchanged ? current : next;
    });
  }, [supermarketGroupIds]);

  const toggleSupermarketExpanded = (groupId: string) => {
    setExpandedSupermarkets((current) =>
      current.includes(groupId)
        ? current.filter((expandedId) => expandedId !== groupId)
        : [...current, groupId],
    );
  };

  const sixtyDaysAgo = useMemo(() => subDays(new Date(), 60).toISOString().split('T')[0], []);
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { data: historyRes } = useDailyPriceHistory({
    productId: id,
    startDate: sixtyDaysAgo,
    endDate: today,
  });

  const chartData = useMemo(() => {
    // For products with hardcoded demo data, always use it so the chart trend
    // stays consistent with the demo forecast.
    if (demoData) {
      return demoData.chartData;
    }
    const raw = historyRes?.data ?? [];
    return raw
      .map((h) => ({ date: h.date, price: parseFloat(h.price) }))
      .filter((d) => !isNaN(d.price));
  }, [historyRes?.data, demoData]);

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
  const priceUpdatedAt =
    prices.length > 0
      ? prices.reduce(
          (latest, p) => (p.updatedAt > latest ? p.updatedAt : latest),
          prices[0].updatedAt,
        )
      : null;

  return (
    <>
      <Stack.Screen options={{ title: product.name }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 120 + Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <Card style={styles.infoCard}>
            <View style={[styles.imageContainer, { backgroundColor: theme.colors.surface }]}>
              {product.imageUrl && !productImgError ? (
                <Image
                  source={{ uri: resolveImageUri(product.imageUrl) ?? product.imageUrl }}
                  style={styles.productImage}
                  resizeMode="contain"
                  onError={() => setProductImgError(true)}
                />
              ) : (
                <Package size={64} color={theme.colors.primary + '40'} />
              )}
            </View>

            <Text style={[styles.productTitle, { color: theme.colors.text }]}>{product.name}</Text>
            {(categoryName || product.brand) && (
              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.textSecondary, marginTop: spacing.xs },
                ]}
              >
                {[categoryName, product.brand].filter(Boolean).join(' · ')}
              </Text>
            )}

            {minPrice != null && (
              <View
                style={[
                  styles.currentPriceBlock,
                  {
                    borderTopColor: theme.colors.borderLight,
                    backgroundColor: theme.colors.surface,
                    width: '100%',
                  },
                ]}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    Current Price Range
                  </Text>
                  {priceUpdatedAt != null && (
                    <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                      Updated {formatDate(priceUpdatedAt)}
                    </Text>
                  )}
                </View>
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
                        -
                      </Text>
                      <PriceText amount={maxPrice} size="lg" />
                    </>
                  )}
                </View>
                <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
                  Across {supermarketCount}{' '}
                  {supermarketCount === 1 ? 'supermarket' : 'supermarkets'}
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 6,
                    marginTop: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: '#fffbeb',
                    paddingHorizontal: spacing.sm,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <Info size={13} color="#f59e0b" style={{ marginTop: 1, flexShrink: 0 }} />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 10,
                      lineHeight: 14,
                      color: '#92400e',
                    }}
                  >
                    <Text style={{ fontWeight: '600' }}>Disclaimer:</Text> Prices are sourced from
                    online data and may differ from in-store prices or be delayed. Please verify at
                    the store.
                  </Text>
                </View>
              </View>
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View
                style={[styles.sectionIconWrap, { backgroundColor: theme.colors.primary + '12' }]}
              >
                <Store size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Sorted by lowest current price
                </Text>
                <Text style={[typography.h3, { color: theme.colors.text }]}>
                  Prices Across Supermarkets
                </Text>
              </View>
            </View>

            {pricesLoading ? (
              <ActivityIndicator
                color={theme.colors.primary}
                style={{ marginVertical: spacing.lg }}
              />
            ) : supermarketPriceGroups.length === 0 ? (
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
              <>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  {userLocation
                    ? `Expand a supermarket to see stores within ${NEARBY_STORE_RADIUS_KM} km of you.`
                    : locationReady
                      ? locationDenied
                        ? 'Turn on location to see nearby stores within 15 km.'
                        : 'Nearby stores are unavailable right now.'
                      : 'Checking your location for nearby stores...'}
                </Text>

                <View style={styles.supermarketList}>
                  {supermarketPriceGroups.map((group, groupIndex) => {
                    const isExpanded = expandedSupermarkets.includes(group.groupId);
                    const nearbySummary = userLocation
                      ? group.nearbyStores.length > 0
                        ? `${group.nearbyStores.length} nearby store${
                            group.nearbyStores.length === 1 ? '' : 's'
                          }`
                        : `No stores within ${NEARBY_STORE_RADIUS_KM} km`
                      : 'Nearby stores require location';
                    const isBest = groupIndex === 0;
                    const globalMin = supermarketPriceGroups[0].lowestPrice ?? 1;
                    const globalMax =
                      supermarketPriceGroups[supermarketPriceGroups.length - 1].lowestPrice ??
                      globalMin;
                    const BAR_MIN = 0.55;
                    const barFill =
                      group.lowestPrice != null && globalMax > globalMin
                        ? BAR_MIN +
                          (1 - BAR_MIN) *
                            ((group.lowestPrice - globalMin) / (globalMax - globalMin))
                        : group.lowestPrice != null
                          ? BAR_MIN
                          : BAR_MIN;
                    // Interpolate bar color: green (best) → neutral (worst)
                    const t = groupIndex / Math.max(supermarketPriceGroups.length - 1, 1);
                    const barColor = isBest
                      ? theme.colors.priceDown
                      : theme.mode === 'dark'
                        ? `rgba(52,211,153,${0.6 - t * 0.45})`
                        : `rgba(5,150,105,${0.7 - t * 0.55})`;

                    return (
                      <View
                        key={group.groupId}
                        style={[
                          styles.supermarketGroup,
                          {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.borderLight,
                          },
                        ]}
                      >
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => toggleSupermarketExpanded(group.groupId)}
                          style={styles.supermarketHeaderRow}
                        >
                          <Text
                            style={[styles.supermarketName, { color: theme.colors.text }]}
                            numberOfLines={1}
                          >
                            {group.supermarketName}
                          </Text>

                          <View
                            style={[
                              styles.priceBarTrack,
                              { backgroundColor: theme.colors.skeleton },
                            ]}
                          >
                            <View
                              style={[
                                styles.priceBarFill,
                                {
                                  width: `${Math.round(barFill * 100)}%`,
                                  backgroundColor: barColor,
                                },
                              ]}
                            />
                          </View>

                          <View style={styles.supermarketPriceCol}>
                            {group.lowestPrice != null ? (
                              <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
                                RM {group.lowestPrice.toFixed(2)}
                              </Text>
                            ) : (
                              <Text style={[typography.body, { color: theme.colors.textTertiary }]}>
                                RM -
                              </Text>
                            )}
                            {isBest && (
                              <View
                                style={[
                                  styles.bestBadge,
                                  { backgroundColor: theme.colors.priceDown },
                                ]}
                              >
                                <Text style={styles.bestBadgeText}>BEST</Text>
                              </View>
                            )}
                          </View>

                          <View
                            style={[
                              styles.chevronBadge,
                              { backgroundColor: theme.colors.background },
                            ]}
                          >
                            {isExpanded ? (
                              <ChevronUp size={16} color={theme.colors.textTertiary} />
                            ) : (
                              <ChevronDown size={16} color={theme.colors.textTertiary} />
                            )}
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <Text
                            style={[
                              typography.caption,
                              styles.nearbySummaryText,
                              {
                                color: theme.colors.textSecondary,
                                borderTopColor: theme.colors.borderLight,
                              },
                            ]}
                          >
                            {nearbySummary}
                          </Text>
                        )}

                        {isExpanded && (
                          <View
                            style={[
                              styles.nearbyStoresPanel,
                              { borderTopColor: theme.colors.borderLight },
                            ]}
                          >
                            <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                              Nearby stores
                            </Text>
                            {storesLoading ? (
                              <ActivityIndicator color={theme.colors.primary} />
                            ) : !userLocation ? (
                              <Text
                                style={[typography.caption, { color: theme.colors.textSecondary }]}
                              >
                                {locationDenied
                                  ? 'Location permission is needed to list nearby stores.'
                                  : 'Waiting for your location to load nearby stores.'}
                              </Text>
                            ) : group.nearbyStores.length === 0 ? (
                              <Text
                                style={[typography.caption, { color: theme.colors.textSecondary }]}
                              >
                                No {group.supermarketName} stores found within{' '}
                                {NEARBY_STORE_RADIUS_KM} km.
                              </Text>
                            ) : (
                              group.nearbyStores.map((store, index) => (
                                <TouchableOpacity
                                  key={store.storeId}
                                  activeOpacity={0.8}
                                  onPress={() =>
                                    router.push({
                                      pathname: '/stores/[id]',
                                      params: { id: store.storeId },
                                    })
                                  }
                                  style={[
                                    styles.nearbyStoreRow,
                                    index === group.nearbyStores.length - 1 &&
                                      styles.nearbyStoreRowLast,
                                    { borderBottomColor: theme.colors.borderLight },
                                  ]}
                                >
                                  <View style={styles.nearbyStoreInfo}>
                                    <Text
                                      style={[
                                        typography.captionMedium,
                                        { color: theme.colors.text },
                                      ]}
                                    >
                                      {store.name}
                                    </Text>
                                    {store.address ? (
                                      <Text
                                        style={[
                                          typography.small,
                                          { color: theme.colors.textSecondary },
                                        ]}
                                        numberOfLines={2}
                                      >
                                        {store.address}
                                      </Text>
                                    ) : null}
                                  </View>
                                  <View style={styles.distanceWrap}>
                                    <MapPin size={14} color={theme.colors.primary} />
                                    <Text
                                      style={[
                                        typography.small,
                                        { color: theme.colors.textSecondary },
                                      ]}
                                    >
                                      {formatDistanceKm(store.distanceKm)}
                                    </Text>
                                  </View>
                                </TouchableOpacity>
                              ))
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View
                style={[styles.sectionIconWrap, { backgroundColor: theme.colors.primary + '12' }]}
              >
                <BarChart3 size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Last 30 days
                </Text>
                <Text style={[typography.h3, { color: theme.colors.text }]}>Price History</Text>
              </View>
            </View>

            {historyHigh != null && historyLow != null && (
              <View style={styles.statsRow}>
                <View
                  style={[
                    styles.statBox,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Highest
                  </Text>
                  <Text style={[typography.bodySemibold, { color: theme.colors.priceUp }]}>
                    {formatPrice(historyHigh)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statBox,
                    styles.statBoxRight,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Lowest
                  </Text>
                  <Text style={[typography.bodySemibold, { color: theme.colors.priceDown }]}>
                    {formatPrice(historyLow)}
                  </Text>
                </View>
              </View>
            )}

            {chartData.length > 0 ? (
              <View
                style={[
                  styles.chartContainer,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.borderLight,
                  },
                ]}
              >
                <PriceLineChart data={chartData} theme={theme} />
              </View>
            ) : null}
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <TrendingUp
                size={18}
                color={predictions.length > 0 ? theme.colors.primary : theme.colors.textTertiary}
              />
              <Text style={[typography.h3, { color: theme.colors.text }]}>Price Forecast</Text>
            </View>

            {predictions.length > 0 ? (
              <>
                {predictions
                  .slice()
                  .sort((a, b) => a.horizonDays - b.horizonDays)
                  .map((p) => {
                    const pct = parseFloat(p.pctChange);
                    const isStable = pct === 0;
                    const isDown = pct < 0;
                    const trendColor = isStable
                      ? theme.colors.priceStable
                      : isDown
                        ? theme.colors.priceDown
                        : theme.colors.priceUp;
                    return (
                      <View
                        key={p.pricePredictionId}
                        style={[
                          styles.forecastRow,
                          {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: theme.colors.border,
                            paddingVertical: spacing.sm,
                          },
                        ]}
                      >
                        <Text
                          style={[typography.body, { color: theme.colors.textSecondary, flex: 1 }]}
                        >
                          {p.horizonDays}-day
                        </Text>
                        <View
                          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
                        >
                          {isStable ? (
                            <Minus size={14} color={trendColor} />
                          ) : isDown ? (
                            <TrendingDown size={14} color={trendColor} />
                          ) : (
                            <TrendingUp size={14} color={trendColor} />
                          )}
                          <Text style={[typography.price, { color: trendColor }]}>
                            {pct > 0 ? '+' : ''}
                            {pct.toFixed(1)}%
                          </Text>
                        </View>
                      </View>
                    );
                  })}

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    marginTop: spacing.md,
                    gap: spacing.xs,
                  }}
                >
                  <Info size={14} color={theme.colors.textTertiary} style={{ marginTop: 2 }} />
                  <Text style={[typography.caption, { color: theme.colors.textTertiary, flex: 1 }]}>
                    This forecast is for reference only and is not guaranteed. Actual prices may
                    vary.
                  </Text>
                </View>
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
        </ScrollView>

        <View
          style={[
            styles.footerBar,
            {
              backgroundColor: theme.colors.background,
              borderTopColor: theme.colors.borderLight,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={styles.bottomButtons}>
            <Button
              title="Set Price Alert"
              variant="outline"
              size="lg"
              onPress={() => router.push({ pathname: '/alerts/create', params: { productId: id } })}
              style={styles.bottomBtn}
            />
            <AddToCartButton productId={id as string} />
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.lg,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
  },

  infoCard: {
    padding: spacing.lg,
    alignItems: 'flex-start',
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
  productTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    marginTop: spacing.lg,
    width: '100%',
  },
  currentPriceBlock: {
    alignItems: 'flex-start',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderRadius: radius.md,
  },
  priceRange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    marginBottom: 2,
  },

  sectionCard: {
    padding: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },

  statsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    gap: 2,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  statBoxRight: {
    alignItems: 'flex-end',
  },
  chartContainer: {
    marginTop: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
  },

  forecastRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  forecastItem: {
    gap: 2,
  },

  supermarketList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  supermarketGroup: {
    borderWidth: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  supermarketHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  supermarketName: {
    width: 96,
    fontSize: 13,
    fontWeight: '600',
  },
  priceBarTrack: {
    flex: 1,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  priceBarFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  supermarketPriceCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 72,
    justifyContent: 'flex-end',
  },
  bestBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  bestBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
  chevronBadge: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supermarketPriceInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  nearbySummaryText: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  nearbyStoresPanel: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  nearbyStoreRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nearbyStoreRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  nearbyStoreInfo: {
    flex: 1,
    gap: 2,
  },
  distanceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 112,
  },

  bottomButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bottomBtn: {
    flex: 1,
  },
  footerBar: {
    borderTopWidth: 1,
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.md,
  },
});
