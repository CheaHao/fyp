import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Stack } from 'expo-router';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { Bell, BellOff, Check, CheckCheck } from 'lucide-react-native';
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
  const direction = metadata?.direction as string | undefined;
  const targetPrice = metadata?.targetPrice as number | undefined;
  const observedPrice = metadata?.observedPrice as number | undefined;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: item.isRead ? theme.colors.surface : (theme.colors.primaryLight ?? '#f0fdf4'),
          borderColor: item.isRead ? theme.colors.borderLight : theme.colors.primary,
          borderLeftWidth: item.isRead ? 1 : 3,
        },
      ]}
    >
      <View style={styles.cardRow}>
        {/* Icon */}
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: item.isRead
                ? theme.colors.borderLight
                : 'rgba(13, 102, 104, 0.12)',
            },
          ]}
        >
          {/* @ts-ignore */}
          <Bell size={16} color={item.isRead ? theme.colors.textTertiary : theme.colors.primary} />
        </View>

        {/* Content */}
        <View style={styles.cardContent}>
          <View style={styles.titleRow}>
            <Text
              style={[
                typography.bodySemibold,
                {
                  color: item.isRead ? theme.colors.textSecondary : theme.colors.text,
                  flex: 1,
                  fontSize: 14,
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {!item.isRead && (
              <View style={[styles.newBadge, { backgroundColor: theme.colors.primary }]}>
                <Text style={styles.newBadgeText}>NEW</Text>
              </View>
            )}
          </View>

          <Text
            style={[
              typography.small,
              {
                color: item.isRead ? theme.colors.textTertiary : theme.colors.textSecondary,
                marginTop: 4,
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
              {targetPrice != null && direction && (
                <View
                  style={[
                    styles.chip,
                    {
                      backgroundColor: direction === 'above' ? '#fef2f2' : '#f0fdf4',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: direction === 'above' ? '#dc2626' : '#16a34a' },
                    ]}
                  >
                    {direction === 'above' ? '↑' : '↓'} RM{Number(targetPrice).toFixed(2)}
                    {observedPrice != null ? ` → RM${Number(observedPrice).toFixed(2)}` : ''}
                  </Text>
                </View>
              )}
            </View>
          )}

          <Text
            style={[
              typography.small,
              { color: theme.colors.textTertiary, marginTop: 6, fontSize: 11 },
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
          contentContainerStyle={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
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
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  cardContent: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  newBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  newBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 8,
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
