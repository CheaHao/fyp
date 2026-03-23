import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Package, Minus, Plus, Trash2, ArrowRightLeft } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useCart, useUpdateCartItem, useRemoveCartItem } from '@/hooks/use-carts';
import { Card, Button, EmptyState, PriceText } from '@/components/ui';

export default function CartDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useCart(id);
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();

  const cart = data;
  const items = cart?.items ?? [];

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!cart) return <EmptyState title="Cart not found" />;

  return (
    <>
      <Stack.Screen options={{ title: cart.name }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        {items.length === 0 ? (
          <EmptyState
            icon={<Package size={48} color={theme.colors.textTertiary} />}
            title="Cart is Empty"
            description="Search for products to add to this cart"
            action={
              <Button title="Search Products" onPress={() => router.push('/(tabs)/search')} />
            }
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.cartItemId}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Card style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
                    <Package size={18} color={theme.colors.primary} />
                  </View>
                  <View style={styles.itemInfo}>
                    <Text
                      numberOfLines={2}
                      style={[typography.bodyMedium, { color: theme.colors.text }]}
                    >
                      {item.product?.name ?? 'Product'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert('Remove', `Remove ${item.product?.name ?? 'item'}?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Remove',
                          style: 'destructive',
                          onPress: () => removeItem.mutate({ cartId: id, itemId: item.cartItemId }),
                        },
                      ])
                    }
                    hitSlop={8}
                  >
                    <Trash2 size={18} color={theme.colors.destructive} />
                  </TouchableOpacity>
                </View>
                <View style={styles.qtyRow}>
                  <TouchableOpacity
                    onPress={() =>
                      item.quantity > 1 &&
                      updateItem.mutate({
                        cartId: id,
                        itemId: item.cartItemId,
                        quantity: item.quantity - 1,
                      })
                    }
                    style={[styles.qtyBtn, { borderColor: theme.colors.border }]}
                  >
                    <Minus size={16} color={theme.colors.text} />
                  </TouchableOpacity>
                  <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
                    {item.quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      updateItem.mutate({
                        cartId: id,
                        itemId: item.cartItemId,
                        quantity: item.quantity + 1,
                      })
                    }
                    style={[styles.qtyBtn, { borderColor: theme.colors.border }]}
                  >
                    <Plus size={16} color={theme.colors.text} />
                  </TouchableOpacity>
                </View>
              </Card>
            )}
            ListFooterComponent={
              <View style={styles.footer}>
                <Button
                  title="Compare Prices"
                  onPress={() => router.push(`/cart/compare/${id}`)}
                  fullWidth
                />
                <Button
                  title="Log as Purchase"
                  variant="outline"
                  onPress={() => router.push(`/spending/log-purchase/${id}`)}
                  fullWidth
                />
              </View>
            }
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  itemCard: {
    padding: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  itemInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});
