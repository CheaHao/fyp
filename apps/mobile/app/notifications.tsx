import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { BellOff, Check, CheckCheck, Package, TrendingDown, TrendingUp } from 'lucide-react-native';
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/use-notifications';
import type { Notification } from '@/types';

function formatTimeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function NotificationCard({
  item,
  onMarkRead,
  theme,
}: {
  item: Notification;
  onMarkRead: (id: string) => void;
  theme: ReturnType<typeof useTheme>;
}) {
  const metadata = item.metadata as Record<string, unknown> | null;
  const supermarkets = (metadata?.supermarkets as string[]) ?? [];
  const direction = (metadata?.direction as string | undefined)?.toLowerCase();
  const targetPrice = metadata?.targetPrice as number | undefined;
  const observedPrice = metadata?.observedPrice as number | undefined;
  const imageUrl = metadata?.imageUrl as string | undefined;
  const isPriceDrop = direction === 'below';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: item.isRead ? theme.colors.surface : (theme.mode === 'dark' ? 'rgba(64,192,87,0.08)' : '#f0fdf4'),
          borderColor: item.isRead ? theme.colors.borderLight : theme.colors.primary,
          borderLeftWidth: item.isRead ? 1 : 3,
        },
      ]}
    >
      <View style={styles.cardRow}>
        {/* Product image / icon */}
        <View style={styles.imageWrap}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.iconFallback,
                {
                  backgroundColor: item.isRead
                    ? theme.colors.borderLight
                    : isPriceDrop
                      ? '#dcfce7'
                      : '#fef9c3',
                },
              ]}
            >
              {/* @ts-ignore */}
              <Package size={18} color={item.isRead ? theme.colors.textTertiary : theme.colors.primary} />
            </View>
          )}
          {/* Direction badge overlay */}
          {!item.isRead && (
            <View
              style={[
                styles.directionBadge,
                { backgroundColor: isPriceDrop ? '#10b981' : '#f59e0b' },
              ]}
            >
              {isPriceDrop
                /* @ts-ignore */
                ? <TrendingDown size={9} color="#fff" />
                /* @ts-ignore */
                : <TrendingUp size={9} color="#fff" />}
            </View>
          )}
        </View>

        {/* Content */}
        <View style={styles.cardContent}>
          <Text
            style={[
              typography.small,
              {
                color: item.isRead ? theme.colors.textSecondary : theme.colors.text,
                lineHeight: 18,
              },
            ]}
            numberOfLines={3}
          >
            {item.body}
          </Text>

          {/* Metadata chips */}
          {(supermarkets.length > 0 || targetPrice != null) && (
            <View style={styles.chipsRow}>
              {supermarkets.map((s) => (
                <View key={s} style={[styles.chip, { backgroundColor: theme.colors.borderLight }]}>
                  <Text style={[styles.chipText, { color: theme.colors.textSecondary }]}>{s}</Text>
                </View>
              ))}
              {targetPrice != null && observedPrice != null && (
                <View
                  style={[
                    styles.chip,
                    { backgroundColor: isPriceDrop ? '#f0fdf4' : '#fffbeb' },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: isPriceDrop ? '#16a34a' : '#d97706' },
                    ]}
                  >
                    RM{Number(observedPrice).toFixed(2)}
                    {'  '}
                    <Text style={{ opacity: 0.6 }}>target RM{Number(targetPrice).toFixed(2)}</Text>
                  </Text>
                </View>
              )}
            </View>
          )}

          <Text
            style={[
              typography.small,
              { color: theme.colors.textTertiary, marginTop: 4, fontSize: 11 },
            ]}
          >
            {formatTimeAgo(item.createdAt)}
          </Text>
        </View>

        {/* Mark-read button */}
        {!item.isRead && (
          <TouchableOpacity
            onPress={() => onMarkRead(item.notificationId)}
            style={styles.readBtn}
            activeOpacity={0.6}
            hitSlop={8}
          >
            {/* @ts-ignore */}
            <Check size={16} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export default function NotificationsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const { data, isLoading, refetch } = useNotifications({ page: 1, limit: 50 });
  const { data: unreadData } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.data ?? [];
  const unreadCount = unreadData?.unreadCount ?? 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const headerRight = useCallback(
    () =>
      unreadCount > 0 ? (
        <TouchableOpacity
          onPress={() => markAllRead.mutate()}
          style={styles.markAllBtn}
          activeOpacity={0.7}
        >
          {/* @ts-ignore */}
          <CheckCheck size={16} color={theme.colors.primary} />
          <Text style={[styles.markAllText, { color: theme.colors.primary }]}>Read all</Text>
        </TouchableOpacity>
      ) : null,
    [unreadCount, markAllRead, theme.colors.primary],
  );

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: theme.colors.background }]}>
        <Stack.Screen options={{ title: 'Notifications', headerRight: undefined }} />
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: 'Notifications', headerRight }} />

      {notifications.length === 0 ? (
        <View style={[styles.center, { flex: 1, paddingBottom: 80 }]}>
          <View style={[styles.emptyIconWrap, { backgroundColor: theme.colors.borderLight }]}>
            {/* @ts-ignore */}
            <BellOff size={24} color={theme.colors.textTertiary} />
          </View>
          <Text
            style={[
              typography.bodySemibold,
              { color: theme.colors.textSecondary, marginTop: spacing.md },
            ]}
          >
            No notifications yet
          </Text>
          <Text
            style={[
              typography.small,
              {
                color: theme.colors.textTertiary,
                marginTop: spacing.xs,
                textAlign: 'center',
                paddingHorizontal: 48,
                lineHeight: 18,
              },
            ]}
          >
            When your price alerts are triggered, you'll see them here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.notificationId}
          renderItem={({ item }) => (
            <NotificationCard
              item={item}
              onMarkRead={(id) => markRead.mutate(id)}
              theme={theme}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: spacing.md,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.lg,
          }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  imageWrap: {
    position: 'relative',
    width: 44,
    height: 44,
    marginTop: 1,
    flexShrink: 0,
  },
  productImage: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
  },
  iconFallback: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: { flex: 1 },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  chip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '600',
  },
  readBtn: {
    padding: 6,
    marginTop: 1,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 4,
  },
  markAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
