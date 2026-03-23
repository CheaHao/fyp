import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useCart, useCartComparison } from '@/hooks/use-carts';
import { useCreateSpending } from '@/hooks/use-spending';
import { Card, Input, Button, PriceText } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import { ActivityIndicator } from 'react-native';

export default function LogPurchaseScreen() {
  const { cartId } = useLocalSearchParams<{ cartId: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data: cartData, isLoading: cartLoading } = useCart(cartId);
  const { data: compData } = useCartComparison(cartId);
  const createSpending = useCreateSpending();

  const cart = cartData;
  const bestRetailer = compData?.[0];

  const [storeId, setStoreId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [itemPrices, setItemPrices] = useState<Record<string, { qty: string; price: string }>>({});

  // Pre-populate from comparison data
  React.useEffect(() => {
    if (bestRetailer?.items && Object.keys(itemPrices).length === 0) {
      const prices: Record<string, { qty: string; price: string }> = {};
      for (const ci of bestRetailer.items) {
        prices[ci.productId] = {
          qty: '1',
          price: ci.price != null ? String(ci.price) : '',
        };
      }
      setItemPrices(prices);
    }
  }, [bestRetailer]);

  const items = cart?.items ?? [];

  const total = useMemo(() => {
    return items.reduce((sum, it) => {
      const ip = itemPrices[it.productId];
      if (!ip) return sum;
      const p = parseFloat(ip.price) || 0;
      const q = parseInt(ip.qty, 10) || 1;
      return sum + p * q;
    }, 0);
  }, [items, itemPrices]);

  const handleSubmit = async () => {
    const validItems = items
      .map((it) => {
        const ip = itemPrices[it.productId];
        const price = parseFloat(ip?.price || '0');
        const qty = parseInt(ip?.qty || '1', 10);
        return price > 0
          ? {
              productId: it.productId,
              quantity: qty,
              unitPrice: price,
            }
          : null;
      })
      .filter(Boolean) as Array<{ productId: string; quantity: number; unitPrice: number }>;

    if (validItems.length === 0) {
      Alert.alert('Error', 'Enter at least one item price');
      return;
    }

    try {
      await createSpending.mutateAsync({
        storeId: storeId.trim() || undefined,
        occurredAt: date,
        totalAmount: total,
        source: 'manual',
        items: validItems,
      });
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save');
    }
  };

  if (cartLoading) {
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

          <Text
            style={[
              typography.h3,
              { color: theme.colors.text, marginTop: spacing['2xl'], marginBottom: spacing.sm },
            ]}
          >
            Items — Edit qty & price
          </Text>

          {items.map((it) => {
            const ip = itemPrices[it.productId] || { qty: String(it.quantity), price: '' };
            return (
              <Card key={it.cartItemId} style={styles.itemCard}>
                <Text
                  numberOfLines={2}
                  style={[typography.bodyMedium, { color: theme.colors.text }]}
                >
                  {it.product?.name ?? it.productId}
                </Text>
                <View style={styles.itemRow}>
                  <Input
                    label="Qty"
                    value={ip.qty}
                    onChangeText={(v) =>
                      setItemPrices((prev) => ({
                        ...prev,
                        [it.productId]: { ...prev[it.productId], qty: v },
                      }))
                    }
                    keyboardType="numeric"
                    containerStyle={{ flex: 1 }}
                  />
                  <Input
                    label="Price (RM)"
                    value={ip.price}
                    onChangeText={(v) =>
                      setItemPrices((prev) => ({
                        ...prev,
                        [it.productId]: { ...prev[it.productId], price: v },
                      }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    containerStyle={{ flex: 2 }}
                  />
                </View>
              </Card>
            );
          })}

          <View style={styles.totalRow}>
            <Text style={[typography.h3, { color: theme.colors.text }]}>Total</Text>
            <Text style={[typography.h2, { color: theme.colors.primary }]}>
              RM {total.toFixed(2)}
            </Text>
          </View>

          <Button
            title="Save Purchase"
            onPress={handleSubmit}
            loading={createSpending.isPending}
            fullWidth
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    paddingBottom: spacing['4xl'],
  },
  itemCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
  },
});
