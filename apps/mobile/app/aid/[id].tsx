import React from 'react';
import { View, Text, ScrollView, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Heart, Store, Package } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAidProgram, useAidEligibleProducts, useAidEligibleSupermarkets } from '@/hooks/use-aid';
import { Card, Badge, Divider, EmptyState } from '@/components/ui';

export default function AidDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { data: progData, isLoading } = useAidProgram(id);
  const { data: productsData } = useAidEligibleProducts(id, { limit: 50 });
  const { data: smData } = useAidEligibleSupermarkets(id);

  const program = progData;
  const products = productsData?.data ?? [];
  const supermarkets = smData?.data ?? [];

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!program) return <EmptyState title="Program Not Found" />;

  return (
    <>
      <Stack.Screen options={{ title: program.name }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Program header */}
        <View style={styles.header}>
          <View style={[styles.iconLg, { backgroundColor: theme.colors.primary + '10' }]}>
            <Heart size={32} color={theme.colors.primary} />
          </View>
          <Text style={[typography.h2, { color: theme.colors.text, marginTop: spacing.md }]}>
            {program.name}
          </Text>
          <Badge label="Available" variant="success" />
          {program.description && (
            <Text
              style={[
                typography.body,
                { color: theme.colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
              ]}
            >
              {program.description}
            </Text>
          )}
        </View>

        <Divider />

        {/* Eligible products */}
        <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.sm }]}>
          Eligible Products ({products.length})
        </Text>
        {products.map((p) => (
          <Card key={p.productId} style={styles.itemCard}>
            <View style={styles.itemRow}>
              <Package size={16} color={theme.colors.primary} />
              <Text style={[typography.body, { color: theme.colors.text, flex: 1 }]}>
                {p.product?.name ?? p.productId}
              </Text>
            </View>
          </Card>
        ))}

        <Divider />

        {/* Participating supermarkets */}
        <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.sm }]}>
          Participating Stores ({supermarkets.length})
        </Text>
        {supermarkets.map((s) => (
          <Card key={s.supermarketId} style={styles.itemCard}>
            <View style={styles.itemRow}>
              <Store size={16} color={theme.colors.primary} />
              <Text style={[typography.body, { color: theme.colors.text }]}>
                {s.supermarket?.name ?? s.supermarketId}
              </Text>
            </View>
          </Card>
        ))}
      </ScrollView>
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
  header: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconLg: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
