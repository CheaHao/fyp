import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, Stack, useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useTheme, typography, spacing } from '@/lib/theme';
import { useAlertRule, useAlertEvents, useDeleteAlertRule } from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { Card, Badge, EmptyState, Button } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';
import type { AlertEvent } from '@/types';

export default function AlertEventsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { data: ruleData } = useAlertRule(id);
  const { data: productData } = useProduct(ruleData?.productId ?? '');
  const { data: eventsData, isLoading } = useAlertEvents(id);
  const deleteRule = useDeleteAlertRule();

  const rule = ruleData;
  const events = eventsData?.data ?? [];
  const productName = rule?.product?.name ?? productData?.name ?? 'Product Alert';

  const handleDelete = () => {
    if (!rule) return;

    Alert.alert('Remove Alert', 'This alert set will be deleted permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRule.mutateAsync(rule.alertRuleId);
            router.replace('/(tabs)/alerts');
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to remove alert');
          }
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: productName }} />
      <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
        {/* Rule summary */}
        {rule && (
          <Card style={styles.summaryCard}>
            <Text style={[typography.bodyMedium, { color: theme.colors.text }]}>
              {productName}
            </Text>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              {rule.direction === 'below'
                ? `Notify when below ${formatPrice(rule.targetPrice)}`
                : `Notify when above ${formatPrice(rule.targetPrice)}`}
            </Text>
            <Badge
              label={rule.isActive ? 'Active' : 'Paused'}
              variant={rule.isActive ? 'success' : 'default'}
            />
            <View style={styles.actionRow}>
              <Button
                title="Edit Alert"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/alerts/create', params: { id: rule.alertRuleId } })
                }
                style={styles.actionButton}
              />
              <Button
                title="Remove Alert"
                variant="destructive"
                onPress={handleDelete}
                loading={deleteRule.isPending}
                style={styles.actionButton}
              />
            </View>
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
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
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
