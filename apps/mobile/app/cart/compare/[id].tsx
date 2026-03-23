import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Store, Trophy } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useCartComparison } from '@/hooks/use-carts';
import { Card, PriceText, Badge, EmptyState } from '@/components/ui';
import { formatPrice } from '@/lib/utils';
import type { CartComparisonRetailer } from '@/types';

function RetailerCard({ item, rank }: { item: CartComparisonRetailer; rank: number }) {
  const theme = useTheme();
  const isBest = rank === 1;

  return (
    <Card
      style={
        [
          styles.card,
          isBest && {
            borderColor: theme.colors.primary,
            borderWidth: 2,
          },
        ] as any
      }
    >
      <View style={styles.cardHeader}>
        <View style={styles.rankRow}>
          {isBest && <Trophy size={18} color={theme.colors.primary} />}
          <Text
            style={[
              typography.bodyMedium,
              {
                color: isBest ? theme.colors.primary : theme.colors.text,
              },
            ]}
          >
            #{rank} {item.supermarketName}
          </Text>
        </View>
        {isBest && <Badge label="Best Price" variant="primary" />}
      </View>

      <PriceText amount={item.totalCost} size="lg" style={{ marginVertical: spacing.sm }} />

      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
        {item.availableCount} / {item.totalItems} items available
      </Text>

      {/* Item breakdown */}
      {item.items?.map((ci) => (
        <View key={ci.productId} style={styles.itemRow}>
          <Text
            numberOfLines={1}
            style={[
              typography.caption,
              { color: theme.colors.text, flex: 1, marginRight: spacing.sm },
            ]}
          >
            {ci.brand ?? ci.productId}
          </Text>
          {ci.price != null ? (
            <Text style={[typography.captionMedium, { color: theme.colors.text }]}>
              {formatPrice(ci.price)}
            </Text>
          ) : (
            <Text style={[typography.caption, { color: theme.colors.textTertiary }]}>N/A</Text>
          )}
        </View>
      ))}
    </Card>
  );
}

export default function CartCompareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { data, isLoading } = useCartComparison(id);

  const retailers = data ?? [];

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (retailers.length === 0) {
    return (
      <EmptyState
        icon={<Store size={48} color={theme.colors.textTertiary} />}
        title="No Comparison Data"
        description="Add items to your cart to compare prices"
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Compare Prices' }} />
      <FlatList
        data={retailers}
        keyExtractor={(r) => r.supermarketId}
        contentContainerStyle={[styles.list, { backgroundColor: theme.colors.background }]}
        renderItem={({ item, index }) => <RetailerCard item={item} rank={index + 1} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    padding: spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.xs,
  },
});
