import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, Dimensions } from 'react-native';
import { Stack } from 'expo-router';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import {
  useMonthlyAnalytics,
  useCategoryBreakdown,
  useStoreBreakdown,
  useSpendingTrends,
} from '@/hooks/use-spending-analytics';
import { Card, Badge } from '@/components/ui';
import { formatPrice } from '@/lib/utils';

const screenWidth = Dimensions.get('window').width;

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  const theme = useTheme();
  return (
    <Card style={styles.statCard}>
      <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text style={[typography.h2, { color: theme.colors.primary, marginTop: 2 }]}>{value}</Text>
      {sub && <Text style={[typography.small, { color: theme.colors.textTertiary }]}>{sub}</Text>}
    </Card>
  );
}

export default function AnalyticsScreen() {
  const theme = useTheme();
  const { data: monthlyData, isLoading: monthlyLoading } = useMonthlyAnalytics();
  const { data: categoryData, isLoading: catLoading } = useCategoryBreakdown();
  const { data: storeData, isLoading: storeLoading } = useStoreBreakdown();

  const monthly = monthlyData ?? [];
  const categories = categoryData ?? [];
  const stores = storeData ?? [];

  const currentMonth = monthly[0];
  const prevMonth = monthly[1];

  const isLoading = monthlyLoading || catLoading || storeLoading;

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Spending Analytics' }} />
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Summary stats */}
        <View style={styles.statsRow}>
          <StatCard
            label="This Month"
            value={currentMonth ? formatPrice(currentMonth.total) : 'RM 0.00'}
            sub={currentMonth ? `${currentMonth.transactionCount} transactions` : undefined}
          />
          <StatCard
            label="Last Month"
            value={prevMonth ? formatPrice(prevMonth.total) : 'RM 0.00'}
          />
        </View>

        {/* Category breakdown */}
        <Text style={[typography.h3, { color: theme.colors.text, marginBottom: spacing.md }]}>
          By Category
        </Text>
        {categories.length === 0 ? (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
            No spending data yet
          </Text>
        ) : (
          categories.map((cat) => (
            <Card key={cat.categoryName} style={styles.breakdownCard}>
              <View style={styles.breakdownRow}>
                <Text style={[typography.bodyMedium, { color: theme.colors.text, flex: 1 }]}>
                  {cat.categoryName}
                </Text>
                <Text style={[typography.bodySemibold, { color: theme.colors.primary }]}>
                  {formatPrice(cat.total)}
                </Text>
              </View>
              <View style={styles.barBg}>
                <View
                  style={[
                    styles.barFill,
                    {
                      backgroundColor: theme.colors.primary,
                      width: `${cat.percentage}%` as unknown as number,
                    },
                  ]}
                />
              </View>
              <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                {cat.percentage.toFixed(1)}%
              </Text>
            </Card>
          ))
        )}

        {/* Store breakdown */}
        <Text
          style={[
            typography.h3,
            { color: theme.colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
          ]}
        >
          By Store
        </Text>
        {stores.length === 0 ? (
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
            No spending data yet
          </Text>
        ) : (
          stores.map((store) => (
            <Card key={store.storeName} style={styles.breakdownCard}>
              <View style={styles.breakdownRow}>
                <Text style={[typography.bodyMedium, { color: theme.colors.text, flex: 1 }]}>
                  {store.storeName}
                </Text>
                <Text style={[typography.bodySemibold, { color: theme.colors.primary }]}>
                  {formatPrice(store.total)}
                </Text>
              </View>
              <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                {store.percentage.toFixed(1)}%
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: spacing['2xl'],
    gap: spacing.md,
    paddingBottom: spacing['4xl'],
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
  },
  breakdownCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
    marginVertical: spacing.xs,
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
});
