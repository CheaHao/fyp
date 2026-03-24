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
} from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, ChevronRight, BellOff, Package } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useAlertRules, useUpdateAlertRule, useDeleteAlertRule } from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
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
  const { data: product } = useProduct(item.productId);
  const condLabel =
    item.direction === 'below'
      ? `Below ${formatPrice(item.targetPrice)}`
      : `Above ${formatPrice(item.targetPrice)}`;
  const productName = item.product?.name ?? product?.name ?? 'Product';
  const productImage = item.product?.imageUrl ?? product?.imageUrl;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card style={{ padding: 16 }}>
        <View className="flex-row items-center">
          <View
            className="w-12 h-12 rounded-xl items-center justify-center mr-3 overflow-hidden"
            style={{ backgroundColor: theme.colors.surface }}
          >
            {productImage ? (
              <Image
                source={{ uri: productImage }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <Package size={22} color={theme.colors.primary} />
            )}
          </View>
          <View className="flex-1 mr-2">
            <Text
              numberOfLines={1}
              className="text-base leading-[22px] font-medium text-gray-900 dark:text-gray-50"
            >
              {productName}
            </Text>
            <Text className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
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
        <View className="flex-row justify-between items-center mt-3 pt-2 border-t border-gray-200 dark:border-slate-700">
          <Text className="text-xs leading-4 text-gray-400 dark:text-gray-500">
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
