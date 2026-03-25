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
import { Plus, ChevronRight, BellOff, Package, Pencil, Trash2 } from 'lucide-react-native';
import { useTheme, spacing, radius, shadows, typography } from '@/lib/theme';
import {
  useAlertRules,
  useUpdateAlertRule,
  useDeleteAlertRule,
} from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { Card, Badge, EmptyState, Button, IconButton } from '@/components/ui';
import { formatPrice, formatDate } from '@/lib/utils';
import type { AlertRule } from '@/types';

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
  const condLabel =
    item.direction === 'below'
      ? `Below ${formatPrice(item.targetPrice)}`
      : `Above ${formatPrice(item.targetPrice)}`;
  const productName = item.product?.name ?? product?.name ?? 'Product';
  const productImage = item.product?.imageUrl ?? product?.imageUrl;

  return (
    <Card padded={false} elevated style={styles.card}>
      <View style={[styles.accent, { backgroundColor: theme.colors.primary }]} />

      <View style={styles.body}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={styles.pressableArea}>
            <View style={styles.pressableContent}>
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
                  <Package size={22} color={theme.colors.primary} />
                )}
              </View>

              <View style={styles.textBlock}>
                <View style={styles.titleRow}>
                  <Text
                    numberOfLines={1}
                    style={[typography.bodySemibold, { color: theme.colors.text, flex: 1 }]}
                  >
                    {productName}
                  </Text>
                  <ChevronRight size={14} color={theme.colors.textTertiary} />
                </View>

                <Text
                  numberOfLines={1}
                  style={[typography.caption, { color: theme.colors.textSecondary }]}
                >
                  {condLabel}
                </Text>

                <View style={styles.metaRow}>
                  <Badge label={item.isActive ? 'Active' : 'Paused'} variant={item.isActive ? 'success' : 'default'} />
                  <Text style={[typography.small, { color: theme.colors.textTertiary }]}>
                    Created {formatDate(item.createdAt)}
                  </Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.switchWrap}>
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
        </View>

        <View
          style={[
            styles.footerRow,
            { borderTopColor: theme.colors.borderLight },
          ]}
        >
          <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
            Quick actions
          </Text>
          <View style={styles.actionRow}>
            <IconButton
              icon={<Pencil size={16} color={theme.colors.primary} />}
              onPress={onEdit}
              variant="surface"
              size={36}
              style={styles.actionIcon}
              disabled={isDeleting}
            />
            <IconButton
              icon={<Trash2 size={16} color={theme.colors.destructive} />}
              onPress={onDelete}
              variant="surface"
              size={36}
              style={[
                styles.actionIcon,
                { backgroundColor: theme.colors.destructive + '12' },
              ]}
              disabled={isDeleting}
            />
          </View>
        </View>
      </View>
    </Card>
  );
}

export default function AlertsScreen() {
  const theme = useTheme();
  const router = useRouter();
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
          contentContainerStyle={{ padding: 16, gap: 12 }}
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

      {rules.length > 0 && (
        <TouchableOpacity
          className="absolute right-6 bottom-6 w-14 h-14 rounded-[28px] items-center justify-center bg-primary-500 dark:bg-primary-400 shadow-lg"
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
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    ...shadows.md,
  },
  accent: {
    height: 4,
  },
  body: {
    padding: spacing.md,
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
  pressableContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  productVisual: {
    width: 52,
    height: 52,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    flex: 1,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  switchWrap: {
    paddingTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionIcon: {
    borderRadius: radius.full,
  },
});
