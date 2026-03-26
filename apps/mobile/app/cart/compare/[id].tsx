import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
  Image,
  TextInput,
  type ImageSourcePropType,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  MapPin,
  Package,
  Store,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart, useCartComparison, useDeleteCart } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { useCreateSpending } from '@/hooks/use-spending';
import { useStores } from '@/hooks/use-retailers';
import { Card, Button, Input, EmptyState, PriceText } from '@/components/ui';
import { API_BASE_URL } from '@/lib/constants';
import { calculateDistanceKm, formatDistanceKm, formatPrice } from '@/lib/utils';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import type { CartComparisonItem, CartComparisonRetailer, CreateSpendingInput } from '@/types';

type SortMode = 'best_price' | 'distance';

type RetailerView = CartComparisonRetailer & {
  distanceKm: number | null;
  nearestStoreId: string | null;
  nearestStoreName: string | null;
};

type DraftItem = {
  productId: string;
  productName: string;
  imageUrl: string | null;
  quantity: string;
  totalPrice: string;
  available: boolean;
};

function normalizeRouteParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function formatItemLabel(count: number, noun = 'item') {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function getPrimaryComparisonItem(items: CartComparisonItem[], productId: string) {
  return items.find((item) => item.productId === productId);
}

function normalizeAmount(value: unknown): number | null {
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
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

const SUPERMARKET_IMAGES: Record<string, ImageSourcePropType> = {
  aeon: require('@/assets/aeon.jpg'),
  'jaya grocer': require('@/assets/jayagrocer.png'),
  jayagrocer: require('@/assets/jayagrocer.png'),
  lotus: require('@/assets/lotus.png'),
  "lotus's": require('@/assets/lotus.png'),
  lotuss: require('@/assets/lotus.png'),
  'midas mart': require('@/assets/midasmart.png'),
  'pandan midas mart': require('@/assets/midasmart.png'),
  'pandan midas': require('@/assets/midasmart.png'),
  mydin: require('@/assets/mydin.png'),
};

export default function CartCompareScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = normalizeRouteParam(rawId);
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const createSpending = useCreateSpending();
  const deleteCart = useDeleteCart();

  const { data: cartData, isLoading: cartLoading } = useCart(id);
  const { data: compareData, isLoading: compareLoading } = useCartComparison(id);
  const { data: storesData, isLoading: storesLoading } = useStores({ page: 1, limit: 1000 });

  const [sortMode, setSortMode] = useState<SortMode>('best_price');
  const [selectedSupermarketId, setSelectedSupermarketId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(false);
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [expandedRetailerId, setExpandedRetailerId] = useState<string | null>(null);
  const [radiusInput, setRadiusInput] = useState('15');

  const cart = cartData;
  const comparison = compareData?.retailers ?? [];
  const cartItems = cart?.items ?? [];
  const stores = storesData?.data ?? [];
  const { data: productMap, isLoading: productsLoading } = useProductsByIds(
    cartItems.map((item) => item.productId),
  );
  const cartProductCount = useMemo(
    () => new Set(cartItems.map((item) => item.productId)).size,
    [cartItems],
  );

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;

        if (permission.status !== 'granted') {
          setLocationDenied(true);
          return;
        }

        const position = await Location.getCurrentPositionAsync({});
        if (!active) return;

        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationDenied(false);
      } catch {
        if (!active) return;
        setLocationDenied(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const retailersWithDistance = useMemo<RetailerView[]>(() => {
    const storesBySupermarket = new Map<string, typeof stores>();
    for (const store of stores) {
      const bucket = storesBySupermarket.get(store.supermarketId) ?? [];
      bucket.push(store);
      storesBySupermarket.set(store.supermarketId, bucket);
    }

    return comparison.map((retailer) => {
      const supermarketsStores = storesBySupermarket.get(retailer.supermarketId) ?? [];
      let nearestStoreId: string | null = null;
      let nearestStoreName: string | null = null;
      let distanceKm: number | null = null;

      if (userLocation) {
        for (const store of supermarketsStores) {
          if (store.lat == null || store.lon == null) continue;
          const distance = calculateDistanceKm(userLocation, {
            latitude: store.lat,
            longitude: store.lon,
          });

          if (distanceKm == null || distance < distanceKm) {
            distanceKm = distance;
            nearestStoreId = store.storeId;
            nearestStoreName = store.name;
          }
        }
      }

      return {
        ...retailer,
        distanceKm,
        nearestStoreId,
        nearestStoreName,
      };
    });
  }, [comparison, stores, userLocation]);

  const sortedRetailers = useMemo(() => {
    return [...retailersWithDistance].sort((a, b) => {
      if (sortMode === 'distance') {
        const aDistance = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const bDistance = b.distanceKm ?? Number.POSITIVE_INFINITY;
        if (aDistance !== bDistance) return aDistance - bDistance;
        if (a.totalCost !== b.totalCost) return a.totalCost - b.totalCost;
      } else {
        if (a.totalCost !== b.totalCost) return a.totalCost - b.totalCost;
        const aDistance = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const bDistance = b.distanceKm ?? Number.POSITIVE_INFINITY;
        if (aDistance !== bDistance) return aDistance - bDistance;
      }

      return a.supermarketName.localeCompare(b.supermarketName);
    });
  }, [retailersWithDistance, sortMode]);

  const canSortByDistance = !!userLocation;
  const radiusKm = useMemo(() => {
    const parsed = Number.parseFloat(radiusInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 15;
  }, [radiusInput]);

  const toggleRetailerExpanded = (supermarketId: string) => {
    setExpandedRetailerId((current) => (current === supermarketId ? null : supermarketId));
  };

  const getProductMeta = (productId: string) => {
    const cartItem = cartItems.find((item) => item.productId === productId);
    const product = productMap.get(productId) ?? cartItem?.product;

    return {
      productName: product?.name ?? 'Product',
      imageUrl: resolveImageUri(product?.imageUrl),
    };
  };

  const buildDraftItems = (retailer: RetailerView): DraftItem[] => {
    return cartItems.map((cartItem) => {
      const comparisonItem = getPrimaryComparisonItem(retailer.items, cartItem.productId);
      const productMeta = getProductMeta(cartItem.productId);
      return {
        productId: cartItem.productId,
        productName: productMeta.productName,
        imageUrl: productMeta.imageUrl,
        quantity: String(cartItem.quantity),
        totalPrice:
          comparisonItem?.available && comparisonItem.price != null
            ? String(comparisonItem.price)
            : '',
        available: !!comparisonItem?.available,
      };
    });
  };

  const openRecordModal = () => {
    if (!selectedRetailer) {
      Alert.alert('Select a supermarket', 'Choose a supermarket before recording spending.');
      return;
    }

    setDraftItems(buildDraftItems(selectedRetailer));
    setRecordModalVisible(true);
  };

  const updateDraftItem = (index: number, field: 'quantity' | 'totalPrice', value: string) => {
    setDraftItems((current) => {
      const next = [...current];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const draftTotal = useMemo(() => {
    return draftItems.reduce((sum, item) => {
      const quantity = Number.parseInt(item.quantity, 10);
      const price = Number.parseFloat(item.totalPrice);
      if (!Number.isFinite(quantity) || !Number.isFinite(price) || quantity <= 0 || price <= 0) {
        return sum;
      }
      return sum + price;
    }, 0);
  }, [draftItems]);

  const handleRecordSpending = async () => {
    if (!selectedRetailer) return;

    const validItems = draftItems
      .map((item) => {
        const quantity = Number.parseInt(item.quantity, 10);
        const price = Number.parseFloat(item.totalPrice);

        if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) {
          return null;
        }

        const lineTotal = roundMoney(price);
        const unitPrice = roundMoney(lineTotal / quantity);

        return {
          productId: item.productId,
          quantity,
          unitPrice,
          lineTotal,
        };
      })
      .filter(Boolean) as CreateSpendingInput['items'];

    if (validItems.length === 0) {
      Alert.alert('Missing item prices', 'Enter at least one product price before recording.');
      return;
    }

    const payload: CreateSpendingInput = {
      storeId: selectedStore?.storeId,
      occurredAt: new Date().toISOString().slice(0, 10),
      totalAmount: roundMoney(validItems.reduce((sum, item) => sum + item.lineTotal, 0)),
      currency: 'MYR',
      source: 'manual',
      items: validItems,
    };

    try {
      await createSpending.mutateAsync(payload);
      try {
        await deleteCart.mutateAsync(id);
      } catch (error: any) {
        setRecordModalVisible(false);
        Alert.alert(
          'Recorded, but cart kept',
          error?.message ?? 'The spending was saved, but the cart could not be removed.',
          [{ text: 'OK', onPress: () => router.replace('/(tabs)') }],
        );
        return;
      }
      setRecordModalVisible(false);
      Alert.alert('Recorded', 'The spending was saved and the cart was removed.', [
        { text: 'OK', onPress: () => router.replace('/(tabs)') },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error?.message ?? 'Failed to record spending');
    }
  };

  const visibleRetailers = useMemo(() => {
    if (!canSortByDistance) return sortedRetailers;
    return sortedRetailers.filter(
      (retailer) => retailer.distanceKm != null && retailer.distanceKm <= radiusKm,
    );
  }, [canSortByDistance, radiusKm, sortedRetailers]);

  const getCoverageCounts = (retailer: RetailerView) => {
    const availableProducts = new Set<string>();

    for (const cartItem of cartItems) {
      const hasAvailableListing = retailer.items.some(
        (comparisonItem) =>
          comparisonItem.productId === cartItem.productId && comparisonItem.available,
      );

      if (hasAvailableListing) {
        availableProducts.add(cartItem.productId);
      }
    }

    return {
      availableCount: availableProducts.size,
      totalItems: cartProductCount,
    };
  };

  const completeRetailers = useMemo(
    () =>
      visibleRetailers.filter(
        (retailer) => getCoverageCounts(retailer).availableCount >= cartProductCount,
      ),
    [cartProductCount, visibleRetailers],
  );
  const incompleteRetailers = useMemo(
    () =>
      visibleRetailers.filter(
        (retailer) => getCoverageCounts(retailer).availableCount < cartProductCount,
      ),
    [cartProductCount, visibleRetailers],
  );

  useEffect(() => {
    if (visibleRetailers.length === 0) {
      setSelectedSupermarketId(null);
      setExpandedRetailerId(null);
      return;
    }

    const nextSelected =
      selectedSupermarketId &&
      visibleRetailers.some((retailer) => retailer.supermarketId === selectedSupermarketId)
        ? selectedSupermarketId
        : visibleRetailers[0].supermarketId;

    setSelectedSupermarketId(nextSelected);
    setExpandedRetailerId((current) =>
      current && visibleRetailers.some((retailer) => retailer.supermarketId === current)
        ? current
        : nextSelected,
    );
  }, [selectedSupermarketId, visibleRetailers]);

  const selectedRetailer = useMemo(
    () =>
      visibleRetailers.find((retailer) => retailer.supermarketId === selectedSupermarketId) ?? null,
    [selectedSupermarketId, visibleRetailers],
  );

  const selectedStore = useMemo(() => {
    if (!selectedRetailer?.nearestStoreId) return null;
    return stores.find((store) => store.storeId === selectedRetailer.nearestStoreId) ?? null;
  }, [selectedRetailer, stores]);
  const selectedCoverage = selectedRetailer ? getCoverageCounts(selectedRetailer) : null;

  const renderRetailerCard = (retailer: RetailerView) => {
    const isSelected = retailer.supermarketId === selectedSupermarketId;
    const isExpanded = expandedRetailerId === retailer.supermarketId;
    const coverageCounts = getCoverageCounts(retailer);
    const isComplete = coverageCounts.availableCount >= coverageCounts.totalItems;
    const missingCount = Math.max(coverageCounts.totalItems - coverageCounts.availableCount, 0);
    const distanceLabel =
      retailer.distanceKm != null ? formatDistanceKm(retailer.distanceKm) : 'Distance unavailable';
    const storeLabel = retailer.nearestStoreName ?? retailer.supermarketName;
    const coverageLabel = isComplete
      ? 'Full cart available'
      : `${formatItemLabel(missingCount, 'item')} missing`;
    const coverageDetail = `${coverageCounts.availableCount}/${coverageCounts.totalItems} items matched`;
    const availableItems = cartItems
      .map((cartItem) => {
        const comparisonItem = getPrimaryComparisonItem(retailer.items, cartItem.productId);
        if (!comparisonItem?.available) return null;
        const productMeta = getProductMeta(cartItem.productId);
        return {
          productId: cartItem.productId,
          productName: productMeta.productName,
          imageUrl: productMeta.imageUrl,
          quantity: cartItem.quantity,
          price: normalizeAmount(comparisonItem.price),
        };
      })
      .filter(Boolean) as Array<{
      productId: string;
      productName: string;
      imageUrl: string | null;
      quantity: number;
      price: number | null;
    }>;
    const unavailableItems = cartItems
      .map((cartItem) => {
        const comparisonItem = getPrimaryComparisonItem(retailer.items, cartItem.productId);
        if (comparisonItem?.available) return null;
        const productMeta = getProductMeta(cartItem.productId);
        return {
          productId: cartItem.productId,
          productName: productMeta.productName,
          imageUrl: productMeta.imageUrl,
          quantity: cartItem.quantity,
        };
      })
      .filter(Boolean) as Array<{
      productId: string;
      productName: string;
      imageUrl: string | null;
      quantity: number;
    }>;
    const allItemCount = availableItems.length + unavailableItems.length;
    const radioLabel = isSelected ? 'Selected store' : 'Select store';
    const toggleExpanded = () => toggleRetailerExpanded(retailer.supermarketId);
    const selectRetailer = () => setSelectedSupermarketId(retailer.supermarketId);
    const supermarketImage = getSupermarketImage(retailer.supermarketName);

    return (
      <View key={retailer.supermarketId} style={styles.retailerRow}>
        <TouchableOpacity
          accessibilityRole="radio"
          accessibilityState={{ checked: isSelected }}
          accessibilityLabel={radioLabel}
          activeOpacity={0.8}
          onPress={selectRetailer}
          style={styles.radioWrap}
        >
          {isSelected ? (
            <CheckCircle2 size={22} color={theme.colors.primary} />
          ) : (
            <Circle size={22} color={theme.colors.textTertiary} />
          )}
        </TouchableOpacity>
        <Card
          style={
            [
              styles.retailerCard,
              {
                borderColor: isSelected ? theme.colors.primary : theme.colors.borderLight,
                backgroundColor: theme.colors.background,
              },
              isSelected && {
                borderColor: theme.colors.primary,
                borderWidth: 2,
              },
            ] as any
          }
        >
          <View style={styles.cardTopRow}>
            {supermarketImage ? (
              <Image source={supermarketImage} style={styles.supermarketImage} resizeMode="cover" />
            ) : (
              <View
                style={[
                  styles.supermarketPlaceholder,
                  {
                    backgroundColor: theme.colors.primary + '12',
                    borderColor: theme.colors.primary + '18',
                  },
                ]}
              >
                <Store size={22} color={theme.colors.primary} />
              </View>
            )}

            <View style={styles.cardTitleBlock}>
              <View style={styles.cardTitleRow}>
                <View style={styles.cardTextBlock}>
                  <Text
                    numberOfLines={2}
                    style={[typography.bodySemibold, { color: theme.colors.text }]}
                  >
                    {storeLabel}
                  </Text>
                  {storeLabel !== retailer.supermarketName ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        typography.caption,
                        { color: theme.colors.textSecondary, marginTop: 2 },
                      ]}
                    >
                      {retailer.supermarketName}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.priceStack}>
                  <Text style={[typography.small, { color: theme.colors.textTertiary }]}>From</Text>
                  <Text style={[typography.bodySemibold, { color: theme.colors.primary }]}>
                    RM {retailer.totalCost.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View style={styles.cardMetaRow}>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: isComplete
                        ? theme.colors.success + '10'
                        : theme.colors.warning + '10',
                      borderColor: isComplete
                        ? theme.colors.success + '22'
                        : theme.colors.warning + '22',
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.small,
                      {
                        color: isComplete ? theme.colors.success : theme.colors.warning,
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {coverageLabel}
                  </Text>
                </View>
                <View
                  style={[
                    styles.cardBadge,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  <MapPin size={13} color={theme.colors.textTertiary} />
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    {distanceLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.cardBottomRow}>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  {coverageDetail}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={toggleExpanded}
                  style={styles.expandRow}
                >
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    {isExpanded ? 'Hide items' : 'View items'}
                  </Text>
                  <View
                    style={[
                      styles.expandIconWrap,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.borderLight,
                      },
                    ]}
                  >
                    {isExpanded ? (
                      <ChevronUp size={16} color={theme.colors.textSecondary} />
                    ) : (
                      <ChevronDown size={16} color={theme.colors.textSecondary} />
                    )}
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {isExpanded && (
            <View style={styles.dropdownContent}>
              <View style={styles.itemGroup}>
                <View style={styles.dropdownHeadingRow}>
                  <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                    Available
                  </Text>
                  <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                    {formatItemLabel(availableItems.length)}
                  </Text>
                </View>
                {availableItems.length > 0 ? (
                  availableItems.map((item) => (
                    <ComparisonProductRow
                      key={item.productId}
                      productName={item.productName}
                      imageUrl={item.imageUrl}
                      quantity={item.quantity}
                      price={item.price}
                    />
                  ))
                ) : (
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    No available items.
                  </Text>
                )}
              </View>

              <View style={styles.itemGroup}>
                <View style={styles.dropdownHeadingRow}>
                  <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                    Unavailable
                  </Text>
                  <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                    {formatItemLabel(unavailableItems.length)}
                  </Text>
                </View>
                {unavailableItems.length > 0 ? (
                  unavailableItems.map((item) => (
                    <ComparisonProductRow
                      key={item.productId}
                      productName={item.productName}
                      imageUrl={item.imageUrl}
                      quantity={item.quantity}
                      price={null}
                      unavailable
                    />
                  ))
                ) : (
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    Everything in the cart is available.
                  </Text>
                )}
              </View>
            </View>
          )}
        </Card>
      </View>
    );
  };

  const isLoading = cartLoading || compareLoading || storesLoading || productsLoading;

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!comparison.length) {
    return (
      <>
        <Stack.Screen
          options={{ title: cart?.name ? `Compare: ${cart.name}` : 'Compare Prices' }}
        />
        <EmptyState
          icon={<Store size={48} color={theme.colors.textTertiary} />}
          title="No comparison data yet"
          description="Add items to your cart to compare supermarkets and record spending."
          action={<Button title="Back to Cart" onPress={() => router.back()} variant="outline" />}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: cart?.name ? `Compare: ${cart.name}` : 'Compare Prices' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 132 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          <Card style={styles.filterCard}>
            <View style={styles.filterHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                  Sort results
                </Text>
                <Text
                  style={[typography.small, { color: theme.colors.textSecondary, marginTop: 2 }]}
                >
                  {sortMode === 'best_price' ? 'Cheapest options first.' : 'Nearest options first.'}
                </Text>
              </View>
            </View>
            <View style={[styles.segmentedRow, { backgroundColor: theme.colors.surface }]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setSortMode('best_price')}
                style={[
                  styles.segmentButton,
                  sortMode === 'best_price' && {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                    ...shadows.sm,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.captionMedium,
                    {
                      color:
                        sortMode === 'best_price'
                          ? theme.colors.primary
                          : theme.colors.textSecondary,
                    },
                  ]}
                >
                  Best price
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => canSortByDistance && setSortMode('distance')}
                disabled={!canSortByDistance}
                style={[
                  styles.segmentButton,
                  !canSortByDistance && { opacity: 0.45 },
                  sortMode === 'distance' &&
                    canSortByDistance && {
                      backgroundColor: theme.colors.background,
                      borderColor: theme.colors.border,
                      ...shadows.sm,
                    },
                ]}
              >
                <Text
                  style={[
                    typography.captionMedium,
                    {
                      color:
                        sortMode === 'distance' && canSortByDistance
                          ? theme.colors.primary
                          : theme.colors.textSecondary,
                    },
                  ]}
                >
                  Distance
                </Text>
              </TouchableOpacity>
            </View>
            {canSortByDistance ? (
              <View style={styles.radiusRow}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      typography.small,
                      { color: theme.colors.textTertiary, marginBottom: spacing.xs },
                    ]}
                  >
                    Distance filter (km)
                  </Text>
                  <Input
                    value={radiusInput}
                    onChangeText={setRadiusInput}
                    keyboardType="decimal-pad"
                    placeholder="15"
                  />
                </View>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  Showing supermarkets within {radiusKm} km.
                </Text>
              </View>
            ) : (
              <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                {locationDenied
                  ? 'Location is off, so distance sorting is unavailable.'
                  : 'Turn on location to sort and filter by distance.'}
              </Text>
            )}
          </Card>

          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderText}>
                <Text style={[typography.h3, { color: theme.colors.text }]}>Full matches</Text>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  These supermarkets can fulfill the whole cart.
                </Text>
              </View>
              <View
                style={[
                  styles.sectionCountBadge,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.success + '24',
                  },
                ]}
              >
                <Text style={[typography.captionMedium, { color: theme.colors.success }]}>
                  {completeRetailers.length}
                </Text>
              </View>
            </View>

            <View style={styles.sectionList}>
              {completeRetailers.length > 0 ? (
                completeRetailers.map((retailer) => renderRetailerCard(retailer))
              ) : (
                <View style={styles.emptyCallout}>
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: theme.colors.textSecondary,
                        textAlign: 'center',
                        marginTop: 4,
                        lineHeight: 18,
                      },
                    ]}
                  >
                    No matches with full cart availability.
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderText}>
                <Text style={[typography.h3, { color: theme.colors.text }]}>Partial matches</Text>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Fallback options when one or more products are missing.
                </Text>
              </View>
              <View
                style={[
                  styles.sectionCountBadge,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.warning + '24',
                  },
                ]}
              >
                <Text style={[typography.captionMedium, { color: theme.colors.warning }]}>
                  {incompleteRetailers.length}
                </Text>
              </View>
            </View>

            <View style={styles.sectionList}>
              {incompleteRetailers.length > 0 ? (
                incompleteRetailers.map((retailer) => renderRetailerCard(retailer))
              ) : (
                <View style={styles.emptyCallout}>
                  <View
                    style={[
                      styles.emptyCalloutIcon,
                      { backgroundColor: theme.colors.warning + '10' },
                    ]}
                  >
                    <Store size={18} color={theme.colors.warning} />
                  </View>
                  <Text
                    style={[
                      typography.bodySemibold,
                      { color: theme.colors.text, textAlign: 'center' },
                    ]}
                  >
                    Every supermarket can fulfill the full cart.
                  </Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(insets.bottom, spacing.lg),
              backgroundColor: theme.colors.background,
              borderTopColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.footerSummary}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                Selected store
              </Text>
              <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                {selectedRetailer?.nearestStoreName ??
                  selectedRetailer?.supermarketName ??
                  'Select a supermarket'}
              </Text>
              {selectedRetailer ? (
                <Text
                  style={[typography.small, { color: theme.colors.textSecondary, marginTop: 2 }]}
                >
                  {selectedCoverage?.availableCount === cartProductCount
                    ? `All ${formatItemLabel(cartProductCount)} available`
                    : `${selectedCoverage?.availableCount ?? 0}/${cartProductCount} items available`}
                </Text>
              ) : null}
            </View>
            {selectedRetailer && (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Total
                </Text>
                <PriceText amount={selectedRetailer.totalCost} size="md" />
              </View>
            )}
          </View>

          <Button
            title="Record Spending"
            onPress={openRecordModal}
            disabled={!selectedRetailer}
            fullWidth
            size="lg"
            style={styles.footerButton}
          />
        </View>

        <Modal
          visible={recordModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setRecordModalVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setRecordModalVisible(false)}
            />
            <KeyboardAvoidingView
              style={styles.modalShell}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View
                style={
                  [
                    styles.modalCard,
                    {
                      backgroundColor: theme.colors.background,
                      borderColor: theme.colors.border,
                      ...shadows.lg,
                    },
                  ] as any
                }
              >
                <View style={[styles.modalHandle, { backgroundColor: theme.colors.border }]} />
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeaderText}>
                    <Text
                      style={[
                        typography.small,
                        styles.modalEyebrow,
                        { color: theme.colors.primary },
                      ]}
                    >
                      Record spending
                    </Text>
                    <Text style={[typography.h3, { color: theme.colors.text, marginTop: 4 }]}>
                      Review paid amounts
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        { color: theme.colors.textSecondary, marginTop: 4, lineHeight: 18 },
                      ]}
                    >
                      Edit only what changed, then save it to spending history.
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setRecordModalVisible(false)}
                    style={[
                      styles.modalCloseButton,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.borderLight,
                      },
                    ]}
                  >
                    <X size={16} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.modalSummaryCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  <View style={styles.modalSummaryTopRow}>
                    <View
                      style={[
                        styles.modalSummaryIcon,
                        {
                          backgroundColor: theme.colors.primary + '12',
                        },
                      ]}
                    >
                      <Store size={16} color={theme.colors.primary} />
                    </View>
                    <View style={[styles.modalSummaryText]}>
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        Supermarket
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[
                          typography.bodySemibold,
                          { color: theme.colors.text, marginTop: 2 },
                        ]}
                      >
                        {selectedRetailer?.supermarketName ?? 'Selected supermarket'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.modalSummaryMeta}>
                    <View
                      style={[
                        styles.modalMetaPill,
                        {
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.borderLight,
                        },
                      ]}
                    >
                      <Package size={14} color={theme.colors.primary} />
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        {draftItems.length} item{draftItems.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.modalMetaPill,
                        {
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.borderLight,
                        },
                      ]}
                    >
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        Estimated {formatPrice(selectedRetailer?.totalCost ?? 0)}
                      </Text>
                    </View>
                  </View>
                </View>

                <ScrollView
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {draftItems.map((item, index) => {
                    return (
                      <DraftProductRow
                        key={item.productId}
                        productName={item.productName}
                        imageUrl={item.imageUrl}
                        quantity={item.quantity}
                        totalPrice={item.totalPrice}
                        available={item.available}
                        onQuantityChange={(value) => updateDraftItem(index, 'quantity', value)}
                        onTotalPriceChange={(value) => updateDraftItem(index, 'totalPrice', value)}
                      />
                    );
                  })}
                </ScrollView>

                <View
                  style={[
                    styles.modalTotalRow,
                    {
                      borderTopColor: theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.modalTotalText}>
                    <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
                      Total to save
                    </Text>
                    <Text
                      style={[
                        typography.small,
                        { color: theme.colors.textSecondary, marginTop: 2 },
                      ]}
                    >
                      Final amount that will be added to your spending history.
                    </Text>
                  </View>
                  <PriceText amount={draftTotal} size="lg" />
                </View>

                <Button
                  title="Record Spending"
                  onPress={handleRecordSpending}
                  loading={createSpending.isPending || deleteCart.isPending}
                  fullWidth
                  size="lg"
                  style={styles.footerButton}
                />
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  headerCard: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  headerEyebrow: {
    ...typography.small,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  headerTopRow: {
    alignItems: 'flex-start',
  },
  headerMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  headerMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  filterCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  sectionBlock: {
    gap: spacing.md,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 0,
    backgroundColor: '#F1F5F9',
    padding: 4,
    borderRadius: radius.full,
  },
  radiusRow: {
    gap: spacing.sm,
  },
  segmentButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  sectionCountBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  sectionList: {
    gap: spacing.sm,
  },
  retailerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  radioWrap: {
    width: 28,
    alignItems: 'center',
    paddingTop: spacing.lg,
  },
  retailerCard: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
  },
  cardMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  cardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  cardTopRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  cardTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  cardTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardBottomRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  emptySectionCard: {
    padding: spacing.lg,
  },
  emptyCallout: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  emptyCalloutIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  footerSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerButton: {
    minHeight: 58,
    borderRadius: radius.xl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalShell: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    maxHeight: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    padding: spacing.lg,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: radius.full,
    marginBottom: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  modalEyebrow: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  modalHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSummaryCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: spacing.md,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  modalSummaryTopRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  modalSummaryIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSummaryText: {
    flex: 1,
    minWidth: 0,
  },
  modalSummaryMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  modalMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  draftCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
    borderRadius: 18,
  },
  draftHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  draftRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  draftStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  draftStatusPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  modalScrollContent: {
    paddingBottom: spacing.sm,
  },
  modalTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    marginBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  modalTotalText: {
    flex: 1,
  },
  supermarketImage: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    flexShrink: 0,
  },
  supermarketPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  selectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  coveragePill: {
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  priceStack: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    gap: 2,
    minWidth: 92,
    flexShrink: 0,
  },
  statusPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  expandIconWrap: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dropdownContent: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#CBD5E1',
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  itemGroup: {
    gap: spacing.sm,
  },
  dropdownHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderRadius: 16,
  },
  productLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minWidth: 0,
  },
  productImage: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    flexShrink: 0,
    overflow: 'hidden',
  },
  productPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  productTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  productRight: {
    minWidth: 72,
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  draftImage: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    flexShrink: 0,
    overflow: 'hidden',
  },
  draftTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  draftFieldWrap: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  draftFieldLabel: {
    ...typography.small,
  },
  draftFieldInput: {
    height: 42,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    ...typography.captionMedium,
  },
});

function ComparisonProductRow({
  productName,
  imageUrl,
  quantity,
  price,
  unavailable = false,
}: {
  productName: string;
  imageUrl: string | null;
  quantity: number;
  price: number | null;
  unavailable?: boolean;
}) {
  const theme = useTheme();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View
      style={[
        styles.productRow,
        {
          backgroundColor: unavailable ? theme.colors.warning + '08' : theme.colors.surface,
          borderColor: unavailable ? theme.colors.warning + '18' : theme.colors.borderLight,
        },
      ]}
    >
      <View style={styles.productLeft}>
        {imageUrl && !imageFailed ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.productImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View
            style={[
              styles.productPlaceholder,
              {
                backgroundColor: theme.colors.primary + '12',
                borderWidth: 1,
                borderColor: theme.colors.primary + '18',
              },
            ]}
          >
            <Package size={16} color={theme.colors.primary} />
          </View>
        )}
        <View style={styles.productTextBlock}>
          <Text numberOfLines={3} style={[typography.captionMedium, { color: theme.colors.text }]}>
            {productName}
          </Text>
          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
            Qty: {quantity}
          </Text>
        </View>
      </View>
      <View style={styles.productRight}>
        <Text
          style={[
            typography.captionMedium,
            { color: unavailable ? theme.colors.warning : theme.colors.primary },
          ]}
        >
          {unavailable ? 'Unavailable' : price != null ? `RM ${price.toFixed(2)}` : 'RM -'}
        </Text>
        {!unavailable ? (
          <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
            Estimated total
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function DraftProductRow({
  productName,
  imageUrl,
  quantity,
  totalPrice,
  available,
  onQuantityChange,
  onTotalPriceChange,
}: {
  productName: string;
  imageUrl: string | null;
  quantity: string;
  totalPrice: string;
  available: boolean;
  onQuantityChange: (value: string) => void;
  onTotalPriceChange: (value: string) => void;
}) {
  const theme = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const parsedTotal = Number.parseFloat(totalPrice);
  const lineTotal = Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : 0;

  return (
    <Card
      style={{
        ...styles.draftCard,
        borderColor: available ? theme.colors.borderLight : theme.colors.warning + '25',
        backgroundColor: theme.colors.background,
      }}
    >
      <View style={styles.draftHeader}>
        {imageUrl && !imageFailed ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.draftImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View
            style={[
              styles.draftImage,
              {
                backgroundColor: theme.colors.primary + '12',
                borderWidth: 1,
                borderColor: theme.colors.primary + '18',
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}
          >
            <Package size={20} color={theme.colors.primary} />
          </View>
        )}
        <View style={styles.draftTextBlock}>
          <Text numberOfLines={3} style={[typography.captionMedium, { color: theme.colors.text }]}>
            {productName}
          </Text>
          <View style={styles.draftStatusRow}>
            <View
              style={[
                styles.draftStatusPill,
                {
                  backgroundColor: available
                    ? theme.colors.primary + '10'
                    : theme.colors.warning + '10',
                  borderColor: available
                    ? theme.colors.primary + '18'
                    : theme.colors.warning + '20',
                },
              ]}
            >
              <Text
                style={[
                  typography.small,
                  {
                    color: available ? theme.colors.primary : theme.colors.warning,
                    fontWeight: '600',
                  },
                ]}
              >
                {available ? 'Matched' : 'Optional'}
              </Text>
            </View>
            <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
              {available
                ? 'Uses the compared store price as a starting point.'
                : 'Leave blank if you did not buy this item.'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.draftRow}>
        <DraftField
          label="Qty"
          value={quantity}
          onChangeText={onQuantityChange}
          keyboardType="numeric"
          placeholder="0"
        />
        <DraftField
          label="Paid (RM)"
          value={totalPrice}
          onChangeText={onTotalPriceChange}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
      </View>

      {lineTotal > 0 ? (
        <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
          Saving {formatPrice(lineTotal)} for this item
        </Text>
      ) : null}
    </Card>
  );
}

function DraftField({
  label,
  value,
  onChangeText,
  keyboardType,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'numeric' | 'decimal-pad';
  placeholder?: string;
}) {
  const theme = useTheme();

  return (
    <View style={styles.draftFieldWrap}>
      <Text style={[styles.draftFieldLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        style={[
          styles.draftFieldInput,
          {
            color: theme.colors.text,
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      />
    </View>
  );
}

function getSupermarketImage(supermarketName: string): ImageSourcePropType | null {
  const normalizedName = supermarketName.trim().toLowerCase();
  if (normalizedName.includes('aeon')) return SUPERMARKET_IMAGES.aeon;
  if (normalizedName.includes('jaya') && normalizedName.includes('grocer'))
    return SUPERMARKET_IMAGES['jaya grocer'];
  if (normalizedName.includes('lotus')) return SUPERMARKET_IMAGES["lotus's"];
  if (normalizedName.includes('midas')) return SUPERMARKET_IMAGES['midas mart'];
  if (normalizedName.includes('mydin')) return SUPERMARKET_IMAGES.mydin;
  return null;
}
