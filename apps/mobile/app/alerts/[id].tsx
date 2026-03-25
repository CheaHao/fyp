import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useAlertRule, useAlertEvents } from '@/hooks/use-alerts';
import { Card, EmptyState } from '@/components/ui';
import { formatDate, formatPrice } from '@/lib/utils';
import type { AlertEvent } from '@/types';

export default function AlertEventsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { data: ruleData } = useAlertRule(id);
  const { data: eventsData, isLoading } = useAlertEvents(id);

  const rule = ruleData;
  const events = eventsData?.data ?? [];
  const productName = rule?.product?.name ?? 'Alert Events';

  return (
    <>
      <Stack.Screen options={{ title: productName }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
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
