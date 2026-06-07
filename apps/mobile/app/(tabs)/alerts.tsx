import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Switch,
  Image,
  Alert,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellOff, Package, Trash2 } from 'lucide-react-native';
import { useTheme, spacing, radius, shadows, typography } from '@/lib/theme';
import {
  useAlertRules,
  useUpdateAlertRule,
  useDeleteAlertRule,
} from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { Card, Badge, EmptyState, Button } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';
import type { AlertRule } from '@/types';

function formatCooldown(minutes: number) {
  if (minutes < 60) {
    return `${minutes} min cooldown`;
  }

  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} hr${hours === 1 ? '' : 's'} cooldown`;
  }

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours} hr ${remainder} min cooldown`;
}

function AlertRuleCard({
  item,
  onPress,
  onToggle,
  onEdit,
  onDelete,
  isDeleting,
}: {
  item: AlertRule;
  onPress: () => void;
  onToggle: (value: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
}) {
  const theme = useTheme();
  const { data: product } = useProduct(item.productId);
  const conditionLabel =
    item.direction === 'below'
      ? `Notify me below ${formatPrice(item.targetPrice)}`
      : `Notify me above ${formatPrice(item.targetPrice)}`;
  const productName = item.product?.name ?? product?.name ?? 'Product';
  const productImage = item.product?.imageUrl ?? product?.imageUrl;
  const statusLabel = item.isActive ? 'Active' : 'Paused';
  const statusVariant = item.isActive ? 'success' : 'default';

  return (
    <Card
      padded={false}
      elevated
      style={[
        styles.card,
        {
          borderColor: theme.colors.borderLight,
          backgroundColor: theme.colors.background,
        },
      ]}
    >
      <View style={styles.body}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={styles.pressableArea}>
            <View style={styles.topRow}>
              <View
                style={[
                  styles.productVisual,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderLight },
                ]}
              >
                {productImage ? (
                  <Image
                    source={{ uri: productImage }}
                    style={styles.productImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Package size={20} color={theme.colors.textTertiary} />
                )}
              </View>

              <View style={styles.textBlock}>
                <Text
                  numberOfLines={2}
                  style={[
                    typography.bodySemibold,
                    styles.titleText,
                    { color: theme.colors.text },
                  ]}
                >
                  {productName}
                </Text>

                <Text
                  numberOfLines={1}
                  style={[
                    typography.captionMedium,
                    styles.conditionText,
                    { color: item.isActive ? theme.colors.primary : theme.colors.textSecondary },
                  ]}
                >
                  {conditionLabel}
                </Text>

                <View style={styles.metaRow}>
                  <Badge label={statusLabel} variant={statusVariant} />
                  <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                    {formatCooldown(item.cooldownMinutes)}
                  </Text>
                </View>

                <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                  Created {formatDate(item.createdAt)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.switchWrap}>
            <Switch
              value={item.isActive}
              onValueChange={onToggle}
              disabled={isDeleting}
              trackColor={{
                false: theme.colors.border,
                true: theme.colors.primary + '45',
              }}
              thumbColor={item.isActive ? theme.colors.primary : theme.colors.textTertiary}
            />
          </View>
        </View>

        <View
          style={[
            styles.footerRow,
            { borderTopColor: theme.colors.borderLight },
          ]}
        >
          <TouchableOpacity
            onPress={onEdit}
            activeOpacity={0.7}
            disabled={isDeleting}
            style={[styles.textAction, { backgroundColor: theme.colors.surface }]}
          >
            <Text style={[typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Edit
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onDelete}
            activeOpacity={0.7}
            disabled={isDeleting}
            style={[
              styles.iconAction,
              { backgroundColor: theme.colors.destructive + '10' },
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={theme.colors.destructive} />
            ) : (
              <Trash2 size={16} color={theme.colors.destructive} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Card>
  );
}

export default function AlertsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isLoading, refetch } = useAlertRules();
  const updateRule = useUpdateAlertRule();
  const deleteRule = useDeleteAlertRule();
  const [refreshing, setRefreshing] = useState(false);
  const [deletingRuleId, setDeletingRuleId] = useState<string | null>(null);

  const rules = data?.data ?? [];

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleDelete = (rule: AlertRule) => {
    if (deletingRuleId) return;

    Alert.alert('Remove Alert', 'This alert set will be deleted permanently.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setDeletingRuleId(rule.alertRuleId);
          try {
            await deleteRule.mutateAsync(rule.alertRuleId);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to remove alert');
          } finally {
            setDeletingRuleId(null);
          }
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-white dark:bg-slate-950">
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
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
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 16 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <AlertRuleCard
              item={item}
              onPress={() => router.push(`/alerts/${item.alertRuleId}`)}
              onToggle={(isActive) =>
                updateRule.mutate({ id: item.alertRuleId, data: { isActive } })
              }
              onEdit={() =>
                router.push({ pathname: '/alerts/create', params: { id: item.alertRuleId } })
              }
              onDelete={() => handleDelete(item)}
              isDeleting={deletingRuleId === item.alertRuleId}
            />
          )}
        />
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    ...shadows.md,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  pressableArea: {
    flex: 1,
  },
  switchWrap: {
    paddingTop: 2,
  },
  productVisual: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    flexShrink: 0,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  titleText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  conditionText: {
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  textAction: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
