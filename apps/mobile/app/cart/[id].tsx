import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useTheme, spacing, radius } from '@/lib/theme';
import { useCart } from '@/hooks/use-carts';
import { Button, EmptyState } from '@/components/ui';
import { CartItemRow } from '@/components/cart/cart-item-row';

export default function CartDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useCart(id);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  const cart = data;
  const items = cart?.items ?? [];
  const selectedCount = selectedItems.size;

  const toggleSelect = useCallback((cartItemId: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(cartItemId)) next.delete(cartItemId);
      else next.add(cartItemId);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    setSelectedItems((prev) =>
      prev.size === items.length ? new Set() : new Set(items.map((i) => i.cartItemId)),
    );
  }, [items]);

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
      ? 'Select items and adjust quantities before comparing prices.'
      : 'Compare this item with nearby supermarkets.';

  const renderListHeader = () => (
    <View style={styles.header}>
      <Text style={[styles.headerLabel, { color: theme.colors.textSecondary }]}>
        {itemCountLabel}
      </Text>
      <Text style={[styles.headerTitle, { color: theme.colors.text }]}>{cart.name}</Text>
      <Text style={[styles.headerSubline, { color: theme.colors.textTertiary }]}>{headerHint}</Text>
      {items.length > 0 && (
        <TouchableOpacity onPress={toggleSelectAll} style={styles.selectAllRow}>
          <View
            style={[
              styles.checkbox,
              selectedItems.size === items.length
                ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
                : { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            {selectedItems.size === items.length && <Check size={12} color="#fff" />}
          </View>
          <Text style={[styles.selectAllText, { color: theme.colors.primary }]}>
            {selectedItems.size === items.length ? 'Deselect All' : 'Select All'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const handleCompare = () => {
    if (selectedCount === 0) return;
    const params = Array.from(selectedItems).join(',');
    router.push(`/cart/compare/${id}?items=${params}`);
  };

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
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => toggleSelect(item.cartItemId)}
                style={[
                  styles.selectableRow,
                  selectedItems.has(item.cartItemId) && {
                    borderColor: theme.colors.primary,
                    backgroundColor: theme.colors.primary + '08',
                  },
                  !selectedItems.has(item.cartItemId) && {
                    borderColor: 'transparent',
                    backgroundColor: 'transparent',
                  },
                ]}
              >
                <View
                  style={[
                    styles.checkbox,
                    selectedItems.has(item.cartItemId)
                      ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
                      : { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                  ]}
                >
                  {selectedItems.has(item.cartItemId) && <Check size={12} color="#fff" />}
                </View>
                <View style={styles.cartItemWrapper}>
                  <CartItemRow cartId={id} item={item} />
                </View>
              </TouchableOpacity>
            )}
            ListHeaderComponent={renderListHeader}
            ListFooterComponent={
              <View style={styles.footer}>
                <Button
                  title={
                    selectedCount > 0
                      ? `Compare Selected (${selectedCount})`
                      : 'Select Items to Compare'
                  }
                  onPress={handleCompare}
                  disabled={selectedCount === 0}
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
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  selectAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: 2,
  },
  cartItemWrapper: {
    flex: 1,
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});
