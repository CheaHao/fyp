import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, Plus, ChevronRight, BellOff } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAlertRules, useUpdateAlertRule, useDeleteAlertRule } from '@/hooks/use-alerts';
import { Card, Badge, EmptyState, Button } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';
import type { AlertRule } from '@/types';

function AlertRuleCard({
  item,
  onPress,
  onToggle,
}: {
  item: AlertRule;
  onPress: () => void;
  onToggle: (value: boolean) => void;
}) {
  const theme = useTheme();
  const condLabel =
    item.direction === 'below'
      ? `Below ${formatPrice(item.targetPrice)}`
      : `Above ${formatPrice(item.targetPrice)}`;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.icon, { backgroundColor: theme.colors.primary + '10' }]}>
            <Bell size={18} color={theme.colors.primary} />
          </View>
          <View style={styles.cardInfo}>
            <Text numberOfLines={1} style={[typography.bodyMedium, { color: theme.colors.text }]}>
              {item.product?.name || 'Product Alert'}
            </Text>
            <Text style={[typography.caption, { color: theme.colors.textSecondary }]}>
              {condLabel}
            </Text>
          </View>
          <Switch
            value={item.isActive}
            onValueChange={onToggle}
            trackColor={{
              false: theme.colors.border,
              true: theme.colors.primary + '60',
            }}
            thumbColor={item.isActive ? theme.colors.primary : theme.colors.textTertiary}
          />
        </View>
        <View style={styles.cardBottom}>
          <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
            Created {formatDate(item.createdAt)}
          </Text>
          <ChevronRight size={14} color={theme.colors.textTertiary} />
        </View>
      </Card>
    </TouchableOpacity>
  );
}

export default function AlertsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, refetch } = useAlertRules();
  const updateRule = useUpdateAlertRule();
  const [refreshing, setRefreshing] = useState(false);

  const rules = data?.data ?? [];

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : rules.length === 0 ? (
        <EmptyState
          icon={<BellOff size={48} color={theme.colors.textTertiary} />}
          title="No Price Alerts"
          description="Get notified when prices drop on products you care about"
          action={<Button title="Create Alert" onPress={() => router.push('/alerts/create')} />}
        />
      ) : (
        <FlatList
          data={rules}
          keyExtractor={(r) => r.alertRuleId}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <AlertRuleCard
              item={item}
              onPress={() => router.push(`/alerts/${item.alertRuleId}`)}
              onToggle={(isActive) =>
                updateRule.mutate({ id: item.alertRuleId, data: { isActive } })
              }
            />
          )}
        />
      )}

      {rules.length > 0 && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={() => router.push('/alerts/create')}
          activeOpacity={0.8}
        >
          <Plus size={24} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    padding: spacing.lg,
  },
  cardTop: {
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
  cardInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  fab: {
    position: 'absolute',
    right: spacing['2xl'],
    bottom: spacing['2xl'],
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
});
