import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Image,
  type ImageSourcePropType,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Store,
  DollarSign,
  Navigation,
  Route,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart, useCartComparison, useDeleteCart } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { useCreateSpending } from '@/hooks/use-spending';
import { Button, EmptyState, PriceText } from '@/components/ui';
import { API_BASE_URL } from '@/lib/constants';
import { formatDistanceKm } from '@/lib/utils';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import type { ComparisonOption, ComparisonAssignment, CreateSpendingInput } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeRouteParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function formatMoney(value: number) {
  return `RM ${value.toFixed(2)}`;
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

type StoreGroup = {
  supermarketId: string;
  supermarketName: string;
  storeName: string;
  distanceKm: number | null;
  assignments: ComparisonAssignment[];
};

function groupAssignmentsByStore(option: ComparisonOption): StoreGroup[] {
  const map = new Map<string, StoreGroup>();
  const storeInfo = new Map(option.stores.map((s) => [s.supermarketId, s]));

  for (const a of option.assignments) {
    let group = map.get(a.assignedSupermarketId);
    if (!group) {
      const info = storeInfo.get(a.assignedSupermarketId);
      group = {
        supermarketId: a.assignedSupermarketId,
        supermarketName: a.assignedSupermarketName,
        storeName: info?.storeName ?? a.assignedSupermarketName,
        distanceKm: info?.distanceKm ?? null,
        assignments: [],
      };
      map.set(a.assignedSupermarketId, group);
    }
    group.assignments.push(a);
  }

  return Array.from(map.values());
}

const LABEL_DISPLAY: Record<string, { title: string; subtitle: string }> = {
  cheapest: { title: 'Cheapest', subtitle: 'Lowest total cost for your cart' },
  nearest: { title: 'Nearest', subtitle: 'Closest stores to your location' },
  fewest_stops: { title: 'Fewest Stops', subtitle: 'Minimum stores to visit' },
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CartCompareScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = normalizeRouteParam(rawId);
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const createSpending = useCreateSpending();
  const deleteCart = useDeleteCart();

  const { data: cart, isLoading: cartLoading } = useCart(id);
  const cartItems = cart?.items ?? [];

  // Location
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [locationDenied, setLocationDenied] = useState(false);
  const [locationLoading, setLocationLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        if (status !== 'granted') {
          setLocationDenied(true);
          setLocationLoading(false);
          return;
        }
        const position = await Location.getCurrentPositionAsync({});
        if (!active) return;
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      } catch {
        if (!active) return;
        setLocationDenied(true);
      } finally {
        if (active) setLocationLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Comparison data
  const { data: compareData, isLoading: compareLoading } = useCartComparison(id, userLocation);

  const { data: productMap, isLoading: productsLoading } = useProductsByIds(
    cartItems.map((i) => i.productId),
  );

  // Selection state
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [expandedStores, setExpandedStores] = useState<Set<string>>(new Set());

  // Build the option cards to display
  const options = useMemo(() => {
    if (!compareData) return [];
    const result: ComparisonOption[] = [];
    if (compareData.cheapest) result.push(compareData.cheapest);
    if (compareData.nearest) result.push(compareData.nearest);
    if (compareData.fewestStops) result.push(compareData.fewestStops);
    return result;
  }, [compareData]);

  // Auto-select first option
  useEffect(() => {
    if (options.length > 0 && !selectedLabel) {
      setSelectedLabel(options[0].label);
    }
  }, [options, selectedLabel]);

  const toggleStore = (key: string) => {
    setExpandedStores((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedOption = useMemo(
    () => options.find((o) => o.label === selectedLabel) ?? null,
    [options, selectedLabel],
  );

  // ─── Record Spending ───────────────────────────────────────────────────────

  const handleDirectRecord = async () => {
    if (!selectedOption) {
      Alert.alert('Select an option', 'Choose an option before recording spending.');
      return;
    }

    const items = selectedOption.assignments.map((a) => {
      const product = productMap?.get(a.productId);
      return {
        productId: a.productId,
        productName: a.productName || product?.name || 'Product',
        quantity: a.quantity,
        lineTotal: a.lineTotal,
      };
    });

    const validItems = items
      .map((item) => {
        if (
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.lineTotal) ||
          item.lineTotal <= 0
        )
          return null;
        const lineTotal = roundMoney(item.lineTotal);
        const unitPrice = roundMoney(lineTotal / item.quantity);
        return { productId: item.productId, quantity: item.quantity, unitPrice, lineTotal };
      })
      .filter(Boolean) as CreateSpendingInput['items'];

    if (validItems.length === 0) {
      Alert.alert('No valid items', 'No items with valid prices found in this option.');
      return;
    }

    const firstStore = selectedOption.stores[0];
    const payload: CreateSpendingInput = {
      storeId: firstStore?.nearestStoreId,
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
        Alert.alert(
          'Recorded, but cart kept',
          error?.message ?? 'The spending was saved, but the cart could not be removed.',
          [{ text: 'OK', onPress: () => router.replace('/(tabs)') }],
        );
        return;
      }
      Alert.alert('Recorded', 'The spending was saved and the cart was removed.', [
        { text: 'OK', onPress: () => router.replace('/(tabs)') },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error?.message ?? 'Failed to record spending');
    }
  };

  // ─── Render helpers ─────────────────────────────────────────────────────────

  const getOptionIcon = (label: string) => {
    switch (label) {
      case 'cheapest':
        return <DollarSign size={15} color="#fff" />;
      case 'nearest':
        return <Navigation size={15} color="#fff" />;
      case 'fewest_stops':
        return <Route size={15} color="#fff" />;
      default:
        return <Store size={15} color="#fff" />;
    }
  };

  const getOptionColor = (label: string) => {
    switch (label) {
      case 'cheapest':
        return theme.colors.primary;
      case 'nearest':
        return '#6366F1';
      case 'fewest_stops':
        return '#0EA5E9';
      default:
        return theme.colors.primary;
    }
  };

  const TAG_COLORS: Record<string, string> = {
    cheapest: theme.colors.primary,
    nearest: '#6366F1',
    fewest_stops: '#0EA5E9',
  };

  const renderOptionCard = (option: ComparisonOption) => {
    const isSelected = selectedLabel === option.label;
    const display = LABEL_DISPLAY[option.label] ?? { title: option.label, subtitle: '' };
    const color = getOptionColor(option.label);
    const storeGroups = groupAssignmentsByStore(option);
    const tradeoffParts: string[] = [];
    if (option.extraCostVsCheapest != null && option.extraCostVsCheapest > 0)
      tradeoffParts.push(`${formatMoney(option.extraCostVsCheapest)} more expensive`);
    if (option.extraDistanceKm != null && option.extraDistanceKm > 0)
      tradeoffParts.push(`${formatDistanceKm(option.extraDistanceKm)} farther`);
    if (option.extraStopsVsFewest != null && option.extraStopsVsFewest > 0)
      tradeoffParts.push(
        `${option.extraStopsVsFewest} extra stop${option.extraStopsVsFewest === 1 ? '' : 's'}`,
      );
    const tradeoffText = tradeoffParts.length > 0 ? tradeoffParts.join(' · ') : 'No trade-offs';

    return (
      <TouchableOpacity
        key={option.label}
        activeOpacity={0.85}
        onPress={() => setSelectedLabel(option.label)}
        style={[
          styles.optionCard,
          {
            borderColor: isSelected ? color : theme.colors.borderLight,
            backgroundColor: isSelected ? color + '08' : theme.colors.surface,
            borderWidth: isSelected ? 2 : 1,
          },
        ]}
      >
        <View style={styles.optionHeader}>
          <View style={styles.optionHeaderLeft}>
            <View style={[styles.optionIconBadge, { backgroundColor: color }]}>
              {getOptionIcon(option.label)}
            </View>
            <View style={styles.optionHeaderText}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '700',
                  color: theme.colors.text,
                  letterSpacing: -0.35,
                }}
              >
                {display.title}
              </Text>
              <Text
                style={[typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}
              >
                {display.subtitle}
              </Text>
              {option.tags && option.tags.length > 1 && (
                <View style={styles.tagRow}>
                  {option.tags
                    .filter((t) => t !== option.label)
                    .map((tag) => (
                      <View
                        key={tag}
                        style={[
                          styles.tagBadge,
                          { backgroundColor: (TAG_COLORS[tag] ?? color) + '18' },
                        ]}
                      >
                        <Text style={[styles.tagBadgeText, { color: TAG_COLORS[tag] ?? color }]}>
                          {LABEL_DISPLAY[tag]?.title ?? tag}
                        </Text>
                      </View>
                    ))}
                </View>
              )}
            </View>
          </View>

          <View style={styles.optionPriceBlock}>
            <Text style={[styles.optionPriceValue, { color }]}>
              {formatMoney(option.totalCost)}
            </Text>
            <View style={styles.optionDistanceBlock}>
              <Text style={[styles.optionDistanceText, { color: theme.colors.textSecondary }]}>
                Total Distance
              </Text>
              <Text style={[styles.optionDistanceValue, { color }]}>
                {option.totalDistanceKm != null
                  ? formatDistanceKm(option.totalDistanceKm)
                  : 'unknown'}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.optionTradeoffRow,
            {
              backgroundColor: isSelected ? color + '0E' : theme.colors.background,
              borderColor: isSelected ? color + '24' : theme.colors.borderLight,
            },
          ]}
        >
          <Text style={[styles.optionTradeoffText, { color: theme.colors.textSecondary }]}>
            {tradeoffText}
          </Text>
        </View>

        <View style={styles.optionFooterRow}>
          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
            {storeGroups.length === 1 ? 'Single-store checkout' : 'Multi-stop split available'}
          </Text>
        </View>
        <View style={styles.optionStoresSection}>
          {storeGroups.map((group) => {
            const storeKey = `${option.label}-${group.supermarketId}`;
            const isOpen = expandedStores.has(storeKey);
            const storeImg = getSupermarketImage(group.supermarketName);

            return (
              <View key={group.supermarketId}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleStore(storeKey)}
                  style={[
                    styles.storeAccordionHeader,
                    {
                      backgroundColor: isOpen ? color + '08' : theme.colors.background,
                      borderColor: isOpen ? color + '20' : theme.colors.borderLight,
                    },
                  ]}
                >
                  {storeImg ? (
                    <Image source={storeImg} style={styles.storeGroupImage} resizeMode="cover" />
                  ) : (
                    <View
                      style={[
                        styles.storeGroupPlaceholder,
                        {
                          backgroundColor: color + '12',
                          borderColor: color + '18',
                        },
                      ]}
                    >
                      <Store size={14} color={color} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 15, fontWeight: '600', color: theme.colors.text }}
                    >
                      {group.storeName}
                    </Text>
                    <View style={styles.storeDistanceRow}>
                      <MapPin size={11} color={theme.colors.textTertiary} />
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        {group.distanceKm != null ? formatDistanceKm(group.distanceKm) : 'Unknown'}
                      </Text>
                      <Text style={{ color: theme.colors.textTertiary, fontSize: 10 }}>·</Text>
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        {group.assignments.length} item{group.assignments.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </View>
                  {isOpen ? (
                    <ChevronUp size={16} color={theme.colors.textTertiary} />
                  ) : (
                    <ChevronDown size={16} color={theme.colors.textTertiary} />
                  )}
                </TouchableOpacity>

                {isOpen && (
                  <View style={styles.storeAccordionBody}>
                    {group.assignments.map((a) => {
                      const product = productMap?.get(a.productId);
                      const imageUrl = resolveImageUri(product?.imageUrl);
                      return (
                        <AssignmentRow
                          key={`${option.label}-${group.supermarketId}-${a.productId}`}
                          assignment={a}
                          imageUrl={imageUrl}
                          accentColor={color}
                        />
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </TouchableOpacity>
    );
  };

  // ─── Loading / Empty states ─────────────────────────────────────────────────

  const isLoading = cartLoading || locationLoading || compareLoading || productsLoading;

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        {locationLoading && !cartLoading && (
          <Text
            style={[
              typography.caption,
              { color: theme.colors.textSecondary, marginTop: spacing.md },
            ]}
          >
            Getting your location…
          </Text>
        )}
      </View>
    );
  }

  if (locationDenied) {
    return (
      <>
        <Stack.Screen
          options={{ title: cart?.name ? `Compare: ${cart.name}` : 'Compare Prices' }}
        />
        <EmptyState
          icon={<MapPin size={48} color={theme.colors.textTertiary} />}
          title="Location Required"
          description="We need your location to find nearby stores and compare prices. Please enable location access in your device settings."
          action={<Button title="Go Back" onPress={() => router.back()} variant="outline" />}
        />
      </>
    );
  }

  if (options.length === 0) {
    return (
      <>
        <Stack.Screen
          options={{ title: cart?.name ? `Compare: ${cart.name}` : 'Compare Prices' }}
        />
        <EmptyState
          icon={<Store size={48} color={theme.colors.textTertiary} />}
          title="No comparison data yet"
          description="No nearby stores carry all the products in your cart. Try adding different items or checking back later."
          action={<Button title="Back to Cart" onPress={() => router.back()} variant="outline" />}
        />
      </>
    );
  }

  // ─── Main render ────────────────────────────────────────────────────────────

  return (
    <>
      <Stack.Screen options={{ title: cart?.name ? `Compare: ${cart.name}` : 'Compare Prices' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 140 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header summary */}
          <View style={styles.summaryBlock}>
            <Text style={[typography.h2, { color: theme.colors.text }]}>Price Comparison</Text>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              {cartItems.length} item{cartItems.length === 1 ? '' : 's'} in your cart
              {' · '}
              {options.length === 1
                ? 'One optimal combination found'
                : `${options.length} options — compare price, distance & stops`}
            </Text>
          </View>

          {/* Option cards */}
          {options.map(renderOptionCard)}
        </ScrollView>

        {/* Footer */}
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
                Selected
              </Text>
              <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                {selectedOption
                  ? (LABEL_DISPLAY[selectedOption.label]?.title ?? selectedOption.label)
                  : 'Choose an option'}
              </Text>
              {selectedOption && (
                <Text
                  style={[typography.small, { color: theme.colors.textSecondary, marginTop: 2 }]}
                >
                  {selectedOption.storeCount} stop{selectedOption.storeCount === 1 ? '' : 's'}
                  {' · '}
                  {selectedOption.assignments.length} item
                  {selectedOption.assignments.length === 1 ? '' : 's'}
                </Text>
              )}
            </View>
            {selectedOption && (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                  Total
                </Text>
                <PriceText amount={selectedOption.totalCost} size="md" />
              </View>
            )}
          </View>

          <Button
            title="Record Spending"
            onPress={handleDirectRecord}
            loading={createSpending.isPending || deleteCart.isPending}
            disabled={!selectedOption}
            fullWidth
            size="lg"
            style={styles.footerButton}
          />
        </View>
      </View>
    </>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function AssignmentRow({
  assignment,
  imageUrl,
  accentColor,
}: {
  assignment: ComparisonAssignment;
  imageUrl: string | null;
  accentColor: string;
}) {
  const theme = useTheme();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View
      style={[
        styles.assignmentRow,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderLight },
      ]}
    >
      <View style={styles.assignmentLeft}>
        {imageUrl && !imageFailed ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.assignmentImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View
            style={[
              styles.assignmentPlaceholder,
              { backgroundColor: accentColor + '12', borderColor: accentColor + '18' },
            ]}
          >
            <Package size={14} color={accentColor} />
          </View>
        )}
        <View style={styles.assignmentTextBlock}>
          <Text
            numberOfLines={2}
            style={{ fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary }}
          >
            {assignment.productName}
          </Text>
          <Text style={{ fontSize: 11, color: theme.colors.textTertiary }}>
            Qty: {assignment.quantity}
            {assignment.brand ? ` · ${assignment.brand}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.assignmentRight}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: accentColor }}>
          RM {assignment.lineTotal.toFixed(2)}
        </Text>
        <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
          RM {Number(assignment.price).toFixed(2)}/unit
        </Text>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.lg },
  summaryBlock: { gap: spacing.xs },

  // Option card
  optionCard: {
    borderRadius: 16,
    padding: spacing.md,
    overflow: 'hidden',
    gap: spacing.md,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  optionHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minWidth: 0,
  },
  optionIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionHeaderText: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  optionPriceBlock: {
    alignItems: 'flex-end',
    flexShrink: 0,
    paddingLeft: spacing.sm,
  },
  optionDistanceBlock: {
    marginTop: 4,
    alignItems: 'flex-end',
  },
  optionPriceValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  optionDistanceText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'right',
  },
  optionDistanceValue: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  optionTradeoffRow: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionTradeoffText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  optionFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  optionStoresSection: {
    gap: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  storesRow: {
    gap: spacing.sm,
  },
  storeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  storeChipImage: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
  },
  storeChipPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeChipText: {
    flex: 1,
    gap: 1,
  },
  storeDistanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  expandIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    gap: spacing.lg,
  },

  // Store grouping
  storeGroup: {
    gap: spacing.sm,
  },
  storeGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  storeGroupImage: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
  },
  storeGroupPlaceholder: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeGroupHeaderText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },

  // Store accordion
  storeAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  storeAccordionBody: {
    paddingLeft: spacing.sm,
    paddingTop: spacing.xs,
    gap: spacing.xs,
  },

  // Dual badge row
  dualBadgeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  dualBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },

  // Assignment row
  assignmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.xs,
    borderWidth: 1,
    borderRadius: 12,
  },
  assignmentLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minWidth: 0,
  },
  assignmentImage: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    flexShrink: 0,
    overflow: 'hidden',
  },
  assignmentPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  assignmentTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  assignmentRight: {
    minWidth: 72,
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },

  // Footer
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
});
