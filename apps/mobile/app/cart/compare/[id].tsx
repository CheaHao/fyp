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
  Check,
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Store,
  X,
  DollarSign,
  Navigation,
  Trophy,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart, useCartComparison, useDeleteCart } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { useCreateSpending } from '@/hooks/use-spending';
import { Card, Button, EmptyState, PriceText } from '@/components/ui';
import { API_BASE_URL } from '@/lib/constants';
import { formatDistanceKm, formatPrice } from '@/lib/utils';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import type { ComparisonOption, ComparisonAssignment, CreateSpendingInput } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeRouteParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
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
  best_of_both: {
    title: 'Cheapest & Nearest',
    subtitle: 'Lowest price at the closest stores',
  },
};

type DraftItem = {
  productId: string;
  productName: string;
  imageUrl: string | null;
  quantity: string;
  totalPrice: string;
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

  // Record spending modal
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);

  // Build the option cards to display
  const options = useMemo(() => {
    if (!compareData) return [];
    const result: ComparisonOption[] = [];
    if (compareData.cheapest) result.push(compareData.cheapest);
    if (compareData.nearest) result.push(compareData.nearest);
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

  const buildDraftItems = (option: ComparisonOption): DraftItem[] => {
    return option.assignments.map((a) => {
      const product = productMap?.get(a.productId);
      return {
        productId: a.productId,
        productName: a.productName || product?.name || 'Product',
        imageUrl: resolveImageUri(product?.imageUrl),
        quantity: String(a.quantity),
        totalPrice: String(a.lineTotal),
      };
    });
  };

  const openRecordModal = () => {
    if (!selectedOption) {
      Alert.alert('Select an option', 'Choose an option before recording spending.');
      return;
    }
    setDraftItems(buildDraftItems(selectedOption));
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
      if (!Number.isFinite(quantity) || !Number.isFinite(price) || quantity <= 0 || price <= 0)
        return sum;
      return sum + price;
    }, 0);
  }, [draftItems]);

  const handleRecordSpending = async () => {
    if (!selectedOption) return;

    const validItems = draftItems
      .map((item) => {
        const quantity = Number.parseInt(item.quantity, 10);
        const price = Number.parseFloat(item.totalPrice);
        if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0)
          return null;
        const lineTotal = roundMoney(price);
        const unitPrice = roundMoney(lineTotal / quantity);
        return { productId: item.productId, quantity, unitPrice, lineTotal };
      })
      .filter(Boolean) as CreateSpendingInput['items'];

    if (validItems.length === 0) {
      Alert.alert('Missing item prices', 'Enter at least one product price before recording.');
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

  // ─── Render helpers ─────────────────────────────────────────────────────────

  const getOptionIcon = (label: string) => {
    switch (label) {
      case 'cheapest':
        return <DollarSign size={18} color="#fff" />;
      case 'nearest':
        return <Navigation size={18} color="#fff" />;
      case 'best_of_both':
        return <Trophy size={18} color="#fff" />;
      default:
        return <Store size={18} color="#fff" />;
    }
  };

  const getOptionColor = (label: string) => {
    switch (label) {
      case 'cheapest':
        return theme.colors.primary;
      case 'nearest':
        return '#6366F1';
      case 'best_of_both':
        return '#D97706';
      default:
        return theme.colors.primary;
    }
  };

  const renderOptionCard = (option: ComparisonOption) => {
    const isSelected = selectedLabel === option.label;
    const display = LABEL_DISPLAY[option.label] ?? {
      title: option.label,
      subtitle: '',
    };
    const color = getOptionColor(option.label);
    const storeGroups = groupAssignmentsByStore(option);

    return (
      <TouchableOpacity
        key={option.label}
        activeOpacity={0.85}
        onPress={() => setSelectedLabel(option.label)}
        style={[
          styles.optionCard,
          {
            borderColor: isSelected ? color : theme.colors.borderLight,
            backgroundColor: isSelected ? color + '06' : theme.colors.background,
            borderWidth: isSelected ? 2 : 1,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.optionHeader}>
          <View style={[styles.optionIconBadge, { backgroundColor: color }]}>
            {getOptionIcon(option.label)}
          </View>
          <View style={styles.optionHeaderText}>
            <Text
              style={{
                fontSize: 17,
                fontWeight: '700',
                color: theme.colors.text,
                letterSpacing: -0.3,
              }}
            >
              {display.title}
            </Text>
            <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
              {display.subtitle}
            </Text>
          </View>
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[typography.small, { color: theme.colors.textTertiary }]}>Total</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color }}>
              RM {option.totalCost.toFixed(2)}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.colors.borderLight }]} />
          <View style={styles.statItem}>
            <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
              Avg. Distance
            </Text>
            <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
              {(() => {
                const distances = storeGroups
                  .map((g) => g.distanceKm)
                  .filter((d): d is number => d != null);
                if (distances.length === 0) return '—';
                const avg = distances.reduce((a, b) => a + b, 0) / distances.length;
                return formatDistanceKm(avg);
              })()}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.colors.borderLight }]} />
          <View style={styles.statItem}>
            <Text style={[typography.small, { color: theme.colors.textTertiary }]}>Stores</Text>
            <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>
              {option.storeCount}
            </Text>
          </View>
        </View>

        {/* Extra cost/distance badges */}
        {option.extraCostVsCheapest != null && option.extraCostVsCheapest > 0 && (
          <View
            style={[
              styles.extraBadge,
              {
                backgroundColor: theme.colors.warning + '10',
                borderColor: theme.colors.warning + '20',
              },
            ]}
          >
            <Text style={[typography.small, { color: theme.colors.warning }]}>
              +RM {option.extraCostVsCheapest.toFixed(2)} vs cheapest
            </Text>
          </View>
        )}
        {option.extraDistanceKm != null && option.extraDistanceKm > 0 && (
          <View
            style={[
              styles.extraBadge,
              { backgroundColor: '#6366F1' + '10', borderColor: '#6366F1' + '20' },
            ]}
          >
            <Text style={[typography.small, { color: '#6366F1' }]}>
              +{option.extraDistanceKm.toFixed(1)} km vs nearest
            </Text>
          </View>
        )}

        {/* Store accordions */}
        <View style={{ gap: spacing.sm }}>
          {storeGroups.map((group) => {
            const storeKey = `${option.label}-${group.supermarketId}`;
            const isOpen = expandedStores.has(storeKey);
            const storeImg = getSupermarketImage(group.supermarketName);

            return (
              <View key={group.supermarketId}>
                {/* Accordion header */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleStore(storeKey)}
                  style={[
                    styles.storeAccordionHeader,
                    {
                      backgroundColor: isOpen ? color + '08' : theme.colors.surface,
                      borderColor: isOpen ? color + '20' : theme.colors.borderLight,
                    },
                  ]}
                >
                  {storeImg ? (
                    <Image source={storeImg} style={styles.storeGroupImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.storeGroupPlaceholder, { backgroundColor: color + '12' }]}>
                      <Store size={14} color={color} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 15, fontWeight: '700', color: theme.colors.text }}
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
                        {group.assignments.length} item
                        {group.assignments.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </View>
                  {isOpen ? (
                    <ChevronUp size={16} color={theme.colors.textTertiary} />
                  ) : (
                    <ChevronDown size={16} color={theme.colors.textTertiary} />
                  )}
                </TouchableOpacity>

                {/* Accordion body */}
                {isOpen && (
                  <View style={styles.storeAccordionBody}>
                    {group.assignments.map((a) => {
                      const product = productMap?.get(a.productId);
                      const imageUrl = resolveImageUri(product?.imageUrl);
                      return (
                        <AssignmentRow
                          key={a.productId}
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
                : 'Choose the cheapest or nearest option'}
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
                  {selectedOption.storeCount} store{selectedOption.storeCount === 1 ? '' : 's'}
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
            onPress={openRecordModal}
            disabled={!selectedOption}
            fullWidth
            size="lg"
            style={styles.footerButton}
          />
        </View>

        {/* Record Spending Modal */}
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
                        { backgroundColor: theme.colors.primary + '12' },
                      ]}
                    >
                      <Store size={16} color={theme.colors.primary} />
                    </View>
                    <View style={styles.modalSummaryText}>
                      <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                        Stores
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[
                          typography.bodySemibold,
                          { color: theme.colors.text, marginTop: 2 },
                        ]}
                      >
                        {selectedOption?.stores.map((s) => s.supermarketName).join(', ') ??
                          'Selected stores'}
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
                        Estimated {formatPrice(selectedOption?.totalCost ?? 0)}
                      </Text>
                    </View>
                  </View>
                </View>

                <ScrollView
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {draftItems.map((item, index) => (
                    <DraftProductRow
                      key={item.productId}
                      productName={item.productName}
                      imageUrl={item.imageUrl}
                      quantity={item.quantity}
                      totalPrice={item.totalPrice}
                      onQuantityChange={(v) => updateDraftItem(index, 'quantity', v)}
                      onTotalPriceChange={(v) => updateDraftItem(index, 'totalPrice', v)}
                    />
                  ))}
                </ScrollView>

                <View style={[styles.modalTotalRow, { borderTopColor: theme.colors.border }]}>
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

function DraftProductRow({
  productName,
  imageUrl,
  quantity,
  totalPrice,
  onQuantityChange,
  onTotalPriceChange,
}: {
  productName: string;
  imageUrl: string | null;
  quantity: string;
  totalPrice: string;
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
        borderColor: theme.colors.borderLight,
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.lg },
  summaryBlock: { gap: spacing.xs },

  // Option card
  optionCard: {
    borderRadius: 20,
    padding: spacing.lg,
    gap: spacing.md,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
    gap: 2,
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
  extraBadge: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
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

  // Dual badge for best_of_both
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

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalShell: { flex: 1, justifyContent: 'flex-end' },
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
  modalEyebrow: { textTransform: 'uppercase', letterSpacing: 0.8 },
  modalHeaderText: { flex: 1, minWidth: 0 },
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
  modalSummaryText: { flex: 1, minWidth: 0 },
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
  modalScrollContent: { paddingBottom: spacing.sm },
  modalTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    marginBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  modalTotalText: { flex: 1 },

  // Draft items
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
  draftImage: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    flexShrink: 0,
    overflow: 'hidden',
  },
  draftTextBlock: { flex: 1, minWidth: 0, gap: spacing.xs },
  draftRow: { flexDirection: 'row', gap: spacing.sm },
  draftFieldWrap: { flex: 1, minWidth: 0, gap: 6 },
  draftFieldLabel: { ...typography.small },
  draftFieldInput: {
    height: 42,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    ...typography.captionMedium,
  },
});
