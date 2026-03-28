import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  SectionList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { AlertTriangle, MapPin, Package, Settings, Trash2 } from 'lucide-react-native';
import { useTheme, typography, spacing, radius as themeRadius } from '@/lib/theme';
import { useMyCart, useCart, useCheckAvailability, useRemoveCartItem } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { Button, EmptyState } from '@/components/ui';
import { CartItemRow } from '@/components/cart/cart-item-row';
import type { UnavailableItem } from '@/types';
import { API_BASE_URL } from '@/lib/constants';

function resolveImageUri(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

export default function CartsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data: cart, isLoading, refetch } = useMyCart();
  const {
    data: cartDetail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useCart(cart?.cartId ?? '');
  const [refreshing, setRefreshing] = useState(false);

  // Location + availability state
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [unavailableItems, setUnavailableItems] = useState<UnavailableItem[]>([]);
  const [availabilityRadius, setAvailabilityRadius] = useState(15);
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  const checkAvailability = useCheckAvailability();
  const removeCartItem = useRemoveCartItem();

  const items = cartDetail?.items ?? [];

  // Fetch product data for unavailable items (cart detail doesn't include product relation)
  const unavailableProductIds_forFetch = useMemo(
    () => unavailableItems.map((u) => u.productId),
    [unavailableItems],
  );
  const { data: unavailableProductMap } = useProductsByIds(unavailableProductIds_forFetch);

  // ─── Request location on mount ────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      console.log('[Cart] Requesting location permission...');
      const { status } = await Location.requestForegroundPermissionsAsync();
      console.log('[Cart] Location permission status:', status);
      if (status !== 'granted') {
        if (!cancelled) setLocationDenied(true);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      console.log('[Cart] Got location:', loc.coords.latitude, loc.coords.longitude);
      if (!cancelled) {
        setUserLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ─── Auto-check availability when location + cart are ready ───────
  useEffect(() => {
    console.log('[Cart] Availability deps:', {
      cartId: cart?.cartId,
      hasLocation: !!userLocation,
      itemCount: items.length,
    });
    if (!cart || !userLocation || items.length === 0) return;
    let cancelled = false;

    (async () => {
      setCheckingAvailability(true);
      console.log('[Cart] Calling check-availability...');
      try {
        const result = await checkAvailability.mutateAsync({
          cartId: cart.cartId,
          lat: userLocation.latitude,
          lon: userLocation.longitude,
        });
        console.log('[Cart] Availability result:', {
          available: result.availableCount,
          unavailable: result.unavailableCount,
        });
        if (!cancelled) {
          setUnavailableItems(result.unavailable);
          setAvailabilityRadius(result.radiusKm);
          setAvailabilityChecked(true);
        }
      } catch (err) {
        console.log('[Cart] Availability check failed:', err);
        // If check fails, allow user to proceed anyway
        if (!cancelled) setAvailabilityChecked(true);
      } finally {
        if (!cancelled) setCheckingAvailability(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Re-run when items change (e.g. after removing an item)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart?.cartId, userLocation, items.length]);

  const onRefresh = async () => {
    setRefreshing(true);
    setAvailabilityChecked(false);
    setUnavailableItems([]);
    await refetch();
    await refetchDetail();
    setRefreshing(false);
  };

  // ─── Unavailable item IDs for filtering ───────────────────────────
  const unavailableProductIds = new Set(unavailableItems.map((u) => u.productId));
  const availableCartItems = items.filter((i) => !unavailableProductIds.has(i.productId));
  const hasUnavailable = unavailableItems.length > 0 && availabilityChecked;

  const handleRemoveSingle = useCallback(
    (cartItemId: string, productName: string) => {
      if (!cart) return;
      Alert.alert('Remove Unavailable Item', `Remove "${productName}" from your cart?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await removeCartItem.mutateAsync({ cartId: cart.cartId, itemId: cartItemId });
            setUnavailableItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
            refetchDetail();
          },
        },
      ]);
    },
    [cart, removeCartItem, refetchDetail],
  );

  const handleRemoveAllUnavailable = useCallback(() => {
    if (!cart || unavailableItems.length === 0) return;
    Alert.alert(
      'Remove All Unavailable',
      `Remove ${unavailableItems.length} unavailable item${unavailableItems.length > 1 ? 's' : ''} from your cart?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove All',
          style: 'destructive',
          onPress: async () => {
            for (const item of unavailableItems) {
              await removeCartItem.mutateAsync({
                cartId: cart.cartId,
                itemId: item.cartItemId,
              });
            }
            setUnavailableItems([]);
            refetchDetail();
          },
        },
      ],
    );
  }, [cart, unavailableItems, removeCartItem, refetchDetail]);

  const handleComparePress = useCallback(() => {
    if (!cart) return;
    router.push(`/cart/compare/${cart.cartId}`);
  }, [cart, router]);

  // ─── Loading / empty states ───────────────────────────────────────
  if (isLoading || detailLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-slate-950">
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!cart || items.length === 0) {
    return (
      <View className="flex-1 bg-white dark:bg-slate-950">
        <EmptyState
          icon={<Package size={48} color={theme.colors.textTertiary} />}
          title="Your Cart is Empty"
          description="Search for products and add them to your cart"
          action={<Button title="Search Products" onPress={() => router.push('/(tabs)/search')} />}
        />
      </View>
    );
  }

  // ─── Section data ─────────────────────────────────────────────────
  type SectionItem =
    | { type: 'cart-item'; cartItemId: string; productId: string }
    | { type: 'unavailable'; item: UnavailableItem };

  const sections: { key: string; title: string; data: SectionItem[] }[] = [
    {
      key: 'available',
      title: `${availableCartItems.length} item${availableCartItems.length === 1 ? '' : 's'}`,
      data: availableCartItems.map((i) => ({
        type: 'cart-item' as const,
        cartItemId: i.cartItemId,
        productId: i.productId,
      })),
    },
  ];

  if (hasUnavailable) {
    sections.push({
      key: 'unavailable',
      title: `Unavailable Items (${unavailableItems.length})`,
      data: unavailableItems.map((i) => ({
        type: 'unavailable' as const,
        item: i,
      })),
    });
  }

  const compareDisabled = hasUnavailable || checkingAvailability;

  return (
    <View className="flex-1 bg-white dark:bg-slate-950">
      {/* ─── Location denied banner ─────────────────────────────────── */}
      {locationDenied && (
        <View
          style={{
            backgroundColor: '#FEF3C7',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
          }}
        >
          <MapPin size={16} color="#D97706" />
          <Text style={[typography.caption, { color: '#92400E', flex: 1 }]}>
            Location access denied. Enable it in Settings for availability checks.
          </Text>
        </View>
      )}

      <SectionList
        sections={sections}
        keyExtractor={(item) =>
          item.type === 'cart-item' ? item.cartItemId : item.item.cartItemId
        }
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: 160,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => {
          if (section.key === 'available') {
            return (
              <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
                <Text
                  style={{
                    color: theme.colors.textSecondary,
                    letterSpacing: 0.6,
                    textTransform: 'uppercase',
                    fontSize: 12,
                  }}
                >
                  {section.title}
                </Text>
                <Text style={[typography.h2, { color: theme.colors.text }]}>My Cart</Text>
                <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>
                  Adjust quantities, then compare prices across retailers.
                </Text>
              </View>
            );
          }

          // Unavailable section header
          return (
            <View style={styles.unavailableSectionHeader}>
              {/* Divider */}
              <View style={[styles.sectionDivider, { backgroundColor: theme.colors.border }]} />

              {/* Header row */}
              <View style={styles.unavailableHeaderRow}>
                <View style={styles.unavailableHeaderLeft}>
                  <View style={styles.unavailableIconCircle}>
                    <AlertTriangle size={16} color="#DC2626" />
                  </View>
                  <View>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '700',
                        color: '#DC2626',
                        letterSpacing: -0.2,
                      }}
                    >
                      Unavailable Items
                    </Text>
                    <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                      {unavailableItems.length} item
                      {unavailableItems.length === 1 ? '' : 's'} not found nearby
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={handleRemoveAllUnavailable}
                  hitSlop={8}
                  style={styles.removeAllBtn}
                >
                  <Trash2 size={14} color="#DC2626" />
                  <Text style={styles.removeAllText}>Remove All</Text>
                </TouchableOpacity>
              </View>

              {/* Info banner */}
              <View style={styles.radiusBanner}>
                <MapPin size={14} color="#D97706" />
                <Text style={{ color: '#92400E', fontSize: 13, flex: 1, lineHeight: 18 }}>
                  These items aren't stocked at any store within{' '}
                  <Text style={{ fontWeight: '700' }}>{availabilityRadius} km</Text> of you.
                </Text>
                <TouchableOpacity
                  onPress={() => router.push('/(tabs)/profile')}
                  style={styles.preferencesChip}
                >
                  <Settings size={12} color="#92400E" />
                  <Text style={styles.preferencesChipText}>Change Radius</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        renderItem={({ item: sectionItem, section }) => {
          if (sectionItem.type === 'cart-item') {
            const cartItem = items.find((i) => i.cartItemId === sectionItem.cartItemId);
            if (!cartItem) return null;
            return (
              <View style={{ marginBottom: spacing.sm }}>
                <CartItemRow cartId={cart.cartId} item={cartItem} />
              </View>
            );
          }

          // Unavailable item row
          const { item: unavailItem } = sectionItem;
          const product = unavailableProductMap?.get(unavailItem.productId);
          const imageUrl = resolveImageUri(product?.imageUrl);
          return (
            <View
              style={[
                styles.unavailableCard,
                {
                  backgroundColor: '#FFF5F5',
                  borderColor: '#FECACA',
                },
              ]}
            >
              <View style={styles.unavailableCardContent}>
                {imageUrl ? (
                  <Image
                    source={{ uri: imageUrl }}
                    style={styles.unavailableImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[styles.unavailableImagePlaceholder, { backgroundColor: '#FECACA40' }]}
                  >
                    <Package size={18} color="#DC2626" />
                  </View>
                )}
                <View style={styles.unavailableCardLeft}>
                  <Text
                    numberOfLines={2}
                    style={{
                      fontSize: 14,
                      fontWeight: '600',
                      color: theme.colors.textSecondary,
                      lineHeight: 20,
                    }}
                  >
                    {unavailItem.productName}
                  </Text>
                  <View style={styles.unavailableMetaRow}>
                    {unavailItem.brand && (
                      <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                        {unavailItem.brand}
                      </Text>
                    )}
                    {unavailItem.brand && (
                      <Text style={{ color: theme.colors.textTertiary, fontSize: 10 }}>·</Text>
                    )}
                    <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                      Qty: {unavailItem.quantity}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    handleRemoveSingle(unavailItem.cartItemId, unavailItem.productName)
                  }
                  style={styles.deleteBtn}
                  hitSlop={8}
                >
                  <Trash2 size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* ─── Checking availability indicator ─────────────────────────── */}
      {checkingAvailability && (
        <View
          style={[
            styles.checkingBanner,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
            },
          ]}
        >
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
            Checking item availability near you…
          </Text>
        </View>
      )}

      {/* ─── Bottom bar ──────────────────────────────────────────────── */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: theme.colors.background,
            borderTopColor: theme.colors.border,
          },
        ]}
      >
        {hasUnavailable && (
          <Text
            style={[
              typography.caption,
              {
                color: '#DC2626',
                textAlign: 'center',
                marginBottom: spacing.xs,
              },
            ]}
          >
            Remove or adjust unavailable items before comparing.
          </Text>
        )}
        <Button
          title="Compare Prices"
          onPress={handleComparePress}
          fullWidth
          variant="primary"
          style={{ height: 50 }}
          disabled={compareDisabled}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  unavailableSectionHeader: {
    marginTop: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sectionDivider: {
    height: 1,
  },
  unavailableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unavailableHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  unavailableIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  removeAllText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },
  radiusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  preferencesChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  preferencesChipText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '600',
  },
  unavailableCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  unavailableCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  unavailableCardLeft: {
    flex: 1,
    gap: 4,
  },
  unavailableImage: {
    width: 42,
    height: 42,
    borderRadius: 8,
    flexShrink: 0,
  },
  unavailableImagePlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  unavailableMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
  },
  checkingBanner: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 90,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    paddingBottom: spacing['2xl'],
    borderTopWidth: 1,
  },
});
