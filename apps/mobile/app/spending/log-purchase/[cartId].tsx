import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Package } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import { useCart, useCartComparison, useDeleteCart } from '@/hooks/use-carts';
import { useProductsByIds } from '@/hooks/use-products';
import { useCreateSpending } from '@/hooks/use-spending';
import { Card, Input, Button } from '@/components/ui';
import { API_BASE_URL } from '@/lib/constants';
import type { CreateSpendingInput } from '@/types';

type DraftPrice = {
  qty: string;
  price: string;
};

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

export default function LogPurchaseScreen() {
  const { cartId: rawCartId } = useLocalSearchParams<{ cartId: string | string[] }>();
  const cartId = normalizeRouteParam(rawCartId);
  const theme = useTheme();
  const router = useRouter();
  const createSpending = useCreateSpending();
  const deleteCart = useDeleteCart();

  const { data: cartData, isLoading: cartLoading } = useCart(cartId);
  const { data: compData, isLoading: compareLoading } = useCartComparison(cartId);

  const [storeId, setStoreId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [itemPrices, setItemPrices] = useState<Record<string, DraftPrice>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const bestRetailer = compData?.retailers?.[0];
  const items = cartData?.items ?? [];
  const { data: productMap, isLoading: productsLoading } = useProductsByIds(
    items.map((item) => item.productId),
  );

  const getProductMeta = (productId: string) => {
    const product = productMap.get(productId) ?? items.find((item) => item.productId === productId)?.product;
    return {
      name: product?.name ?? 'Product',
      imageUrl: resolveImageUri(product?.imageUrl),
    };
  };

  useEffect(() => {
    if (!bestRetailer || Object.keys(itemPrices).length > 0) return;

    const prices: Record<string, DraftPrice> = {};
    for (const comparisonItem of bestRetailer.items) {
      prices[comparisonItem.productId] = {
        qty: '1',
        price: comparisonItem.available && comparisonItem.price != null ? String(comparisonItem.price) : '',
      };
    }
    setItemPrices(prices);
  }, [bestRetailer, itemPrices]);

  const total = useMemo(() => {
    return items.reduce((sum, item) => {
      const draft = itemPrices[item.productId];
      const price = Number.parseFloat(draft?.price ?? '');
      const qty = Number.parseInt(draft?.qty ?? String(item.quantity), 10) || 1;
      if (!Number.isFinite(price) || price <= 0 || qty <= 0) return sum;
      return sum + price * qty;
    }, 0);
  }, [items, itemPrices]);

  const handleSubmit = async () => {
    const validItems = items
      .map((item) => {
        const draft = itemPrices[item.productId];
        const quantity = Number.parseInt(draft?.qty ?? String(item.quantity), 10) || 1;
        const enteredTotal = Number.parseFloat(draft?.price ?? '');
        const lineTotal = roundMoney(enteredTotal);
        const unitPrice = roundMoney(lineTotal / quantity);
        if (!Number.isFinite(unitPrice) || unitPrice <= 0 || quantity <= 0) {
          return null;
        }

        return {
          productId: item.productId,
          quantity,
          unitPrice,
          lineTotal,
        };
      })
      .filter(Boolean) as CreateSpendingInput['items'];

    if (validItems.length === 0) {
      Alert.alert('Error', 'Enter at least one item price');
      return;
    }

    try {
      await createSpending.mutateAsync({
        storeId: storeId.trim() || undefined,
        occurredAt: date,
        totalAmount: roundMoney(validItems.reduce((sum, item) => sum + item.lineTotal, 0)),
        currency: 'MYR',
        source: 'manual',
        items: validItems,
      });
      try {
        await deleteCart.mutateAsync(cartId);
      } catch (err: any) {
        Alert.alert(
          'Recorded, but cart kept',
          err?.message ?? 'The spending was saved, but the cart could not be removed.',
          [{ text: 'OK', onPress: () => router.replace('/(tabs)') }],
        );
        return;
      }
      Alert.alert('Recorded', 'The spending was saved and the cart was removed.', [
        { text: 'OK', onPress: () => router.replace('/(tabs)') },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save');
    }
  };

  if (cartLoading || compareLoading || productsLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Log Purchase' }} />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card
            style={{
              ...styles.heroCard,
              backgroundColor: theme.colors.primary + '08',
              borderColor: theme.colors.primary + '18',
            }}
            elevated
          >
            <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Record purchase
            </Text>
            <Text style={[typography.h2, { color: theme.colors.text, marginTop: 4 }]}>
              {cartData?.name ?? 'Shopping cart'}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: theme.colors.textSecondary, marginTop: 6, lineHeight: 18 },
              ]}
            >
              Review each item, enter the quantity and the total paid, then save it to spending history.
            </Text>

            <View style={styles.metaGrid}>
              <View
                style={[
                  styles.metaBlock,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.primary + '16',
                  },
                ]}
              >
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>Date</Text>
                <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>{date}</Text>
              </View>
              <View
                style={[
                  styles.metaBlock,
                  {
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.primary + '16',
                  },
                ]}
              >
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>Best match</Text>
                <Text
                  numberOfLines={2}
                  style={[typography.bodyMedium, { color: theme.colors.text }]}
                >
                  {bestRetailer?.supermarketName ?? 'Unknown'}
                </Text>
              </View>
            </View>
          </Card>

          <Card
            style={{
              ...styles.formCard,
              borderColor: theme.colors.borderLight,
            }}
          >
            <Input
              label="Store ID (optional)"
              value={storeId}
              onChangeText={setStoreId}
              placeholder="Store ID"
            />
            <Input
              label="Date (YYYY-MM-DD)"
              value={date}
              onChangeText={setDate}
              containerStyle={{ marginTop: spacing.lg }}
            />
          </Card>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={[typography.h3, { color: theme.colors.text }]}>Items</Text>
              <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                Edit quantity and the total paid for each product.
              </Text>
            </View>
          </View>

          {items.map((item) => {
            const draft = itemPrices[item.productId] ?? {
              qty: String(item.quantity),
              price: '',
            };
            const meta = getProductMeta(item.productId);
            const parsedPrice = Number.parseFloat(draft.price);
            const parsedQty = Number.parseInt(draft.qty, 10);
            const lineTotal =
              Number.isFinite(parsedPrice) && parsedPrice > 0 && Number.isFinite(parsedQty) && parsedQty > 0
                ? parsedPrice * parsedQty
                : 0;
            const hasPrice = draft.price.trim().length > 0;

            return (
              <Card
                key={item.cartItemId}
                style={{
                  ...styles.itemCard,
                  borderColor: hasPrice ? theme.colors.success + '20' : theme.colors.borderLight,
                  backgroundColor: hasPrice ? theme.colors.success + '05' : theme.colors.background,
                }}
                elevated
              >
                <View style={styles.itemHeader}>
                  {meta.imageUrl && !failedImages[item.productId] ? (
                    <Image
                      source={{ uri: meta.imageUrl }}
                      style={styles.itemImage}
                      resizeMode="cover"
                      onError={() =>
                        setFailedImages((current) => ({
                          ...current,
                          [item.productId]: true,
                        }))
                      }
                    />
                  ) : (
                    <View
                      style={[
                        styles.itemImagePlaceholder,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.borderLight,
                        },
                      ]}
                    >
                      <Package size={18} color={theme.colors.textTertiary} />
                    </View>
                  )}
                  <View style={styles.itemTextBlock}>
                    <Text
                      numberOfLines={4}
                      style={[typography.bodyMedium, { color: theme.colors.text, lineHeight: 20 }]}
                    >
                      {meta.name}
                    </Text>
                    <View style={styles.itemMetaRow}>
                      <View
                        style={[
                          styles.itemMetaPill,
                          {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.borderLight,
                          },
                        ]}
                      >
                        <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                          Qty in cart: {item.quantity}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.itemMetaPill,
                          {
                            backgroundColor: hasPrice ? theme.colors.success + '12' : theme.colors.warning + '12',
                            borderColor: hasPrice ? theme.colors.success + '20' : theme.colors.warning + '20',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.small,
                            { color: hasPrice ? theme.colors.success : theme.colors.warning },
                          ]}
                        >
                          {hasPrice ? 'Price filled' : 'Needs price'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.itemRow}>
                  <Input
                    label="Qty"
                    value={draft.qty}
                    onChangeText={(value) =>
                      setItemPrices((current) => ({
                        ...current,
                        [item.productId]: { ...draft, qty: value },
                      }))
                    }
                    keyboardType="numeric"
                    containerStyle={{ flex: 1, minWidth: 110 }}
                  />
                  <Input
                    label="Total Price (RM)"
                    value={draft.price}
                    onChangeText={(value) =>
                      setItemPrices((current) => ({
                        ...current,
                        [item.productId]: { ...draft, price: value },
                      }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    containerStyle={{ flex: 2, minWidth: 170 }}
                  />
                </View>

                <View
                  style={[
                    styles.itemFooter,
                    {
                      borderTopColor: theme.colors.borderLight,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    Line total
                  </Text>
                  <Text style={[typography.bodySemibold, { color: theme.colors.primary }]}>
                    RM {lineTotal.toFixed(2)}
                  </Text>
                </View>
              </Card>
            );
          })}

          <Card
            style={{
              ...styles.summaryCard,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.borderLight,
            }}
          >
            <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Ready to record
            </Text>
            <View style={styles.totalRow}>
              <Text style={[typography.h3, { color: theme.colors.text }]}>Total</Text>
              <Text style={[typography.h2, { color: theme.colors.primary }]}>
                RM {total.toFixed(2)}
              </Text>
            </View>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              We will only save items with a valid quantity and price.
            </Text>
            <Button
              title="Record Spending"
              onPress={handleSubmit}
              loading={createSpending.isPending || deleteCart.isPending}
              fullWidth
              style={{ marginTop: spacing.md }}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['4xl'],
    gap: spacing.lg,
  },
  heroCard: {
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: 28,
    borderWidth: 1,
    ...shadows.sm,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metaBlock: {
    flex: 1,
    minWidth: 140,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    gap: 4,
  },
  formCard: {
    padding: spacing.lg,
    borderRadius: 24,
    gap: spacing.md,
    borderWidth: 1,
  },
  sectionHeader: {
    gap: 4,
  },
  itemCard: {
    padding: spacing.lg,
    borderRadius: 24,
    gap: spacing.md,
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    backgroundColor: '#fff',
    flexShrink: 0,
    overflow: 'hidden',
  },
  itemImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  itemTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },
  itemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  itemMetaPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  itemRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summaryCard: {
    padding: spacing.lg,
    borderRadius: 24,
    gap: spacing.md,
    borderWidth: 1,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
