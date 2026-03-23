import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAlertRule, useAlertEvents } from '@/hooks/use-alerts';
import { Card, Badge, EmptyState } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';
import type { AlertEvent } from '@/types';

export default function AlertEventsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { data: ruleData } = useAlertRule(id);
  const { data: eventsData, isLoading } = useAlertEvents(id);

  const rule = ruleData;
  const events = eventsData?.data ?? [];

  return (
    <>
      <Stack.Screen options={{ title: rule?.product?.name || 'Alert Events' }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        {/* Rule summary */}
        {rule && (
          <Card style={styles.summaryCard}>
            <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
              {rule.product?.name ?? rule.productId}
            </Text>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              {rule.direction === 'below'
                ? `Notify when below ${formatPrice(rule.targetPrice)}`
                : `Notify when above ${formatPrice(rule.targetPrice)}`}
            </Text>
            <Badge label="Active" variant="success" />
          </Card>
        )}

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Bell size={48} color={theme.colors.textTertiary} />}
            title="No Events Yet"
            description="You'll see events here when the alert triggers"
          />
        ) : (
          <FlatList
            data={events}
            keyExtractor={(e) => e.alertEventId}
            contentContainerStyle={styles.list}
            renderItem={({ item }: { item: AlertEvent }) => (
              <Card style={styles.eventCard}>
                <View style={styles.eventRow}>
                  <Text style={[typography.priceSmall, { color: theme.colors.priceDown }]}>
                    {formatPrice(item.observedPrice)}
                  </Text>
                  <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
                    {formatDate(item.triggeredAt)}
                  </Text>
                </View>
              </Card>
            )}
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryCard: {
    margin: spacing.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  eventCard: {
    padding: spacing.md,
  },
  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
