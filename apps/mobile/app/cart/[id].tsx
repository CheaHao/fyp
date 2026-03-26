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

  const itemCountLabel = `${items.length} item${items.length === 1 ? '' : 's'}`;
  const headerHint =
    items.length > 1
      ? 'Adjust quantities before comparing prices across retailers.'
      : 'Compare this item with nearby supermarkets.';

  const renderListHeader = () => (
    <View style={styles.header}>
      <Text style={[styles.headerLabel, { color: theme.colors.textSecondary }]}>
        {itemCountLabel}
      </Text>
      <Text style={[styles.headerTitle, { color: theme.colors.text }]}>{cart.name}</Text>
      <Text style={[styles.headerSubline, { color: theme.colors.textTertiary }]}>{headerHint}</Text>
    </View>
  );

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
            ListHeaderComponent={renderListHeader}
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
  header: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  headerLabel: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  headerTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  headerSubline: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});
