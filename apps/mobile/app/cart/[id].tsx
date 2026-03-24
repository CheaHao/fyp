import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTheme, spacing } from '@/lib/theme';
import { useCart } from '@/hooks/use-carts';
import { Button, EmptyState } from '@/components/ui';
import { CartItemRow } from '@/components/cart/cart-item-row';

export default function CartDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useCart(id);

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
            renderItem={({ item }) => <CartItemRow cartId={id} item={item} />}
            ListFooterComponent={
              <View style={styles.footer}>
                <Button
                  title="Compare Prices"
                  onPress={() => router.push(`/cart/compare/${id}`)}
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
  footer: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});
