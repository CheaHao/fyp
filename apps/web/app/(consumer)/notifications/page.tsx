'use client';

import { useState } from 'react';
import { Bell, BellOff, Check, CheckCheck, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/use-notifications';
import { cn } from '@/lib/utils';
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

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: Notification;
  onMarkRead: (id: string) => void;
}) {
  const metadata = notification.metadata as Record<string, unknown> | null;
  const supermarkets = (metadata?.supermarkets as string[]) ?? [];
  const direction = metadata?.direction as string | undefined;
  const targetPrice = metadata?.targetPrice as number | undefined;
  const observedPrice = metadata?.observedPrice as number | undefined;

  return (
    <article
      className={cn(
        'group rounded-xl border transition-all duration-200',
        notification.isRead
          ? 'border-border/60 bg-card hover:border-border'
          : 'border-emerald-200 bg-emerald-50/40 shadow-sm hover:shadow dark:border-emerald-800/60 dark:bg-emerald-950/15',
      )}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        <div
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
            notification.isRead
              ? 'bg-muted'
              : 'bg-emerald-100 dark:bg-emerald-900/30',
          )}
        >
          <Bell
            className={cn(
              'size-4',
              notification.isRead ? 'text-muted-foreground' : 'text-emerald-600 dark:text-emerald-400',
            )}
          />
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className={cn('text-sm font-semibold', notification.isRead ? 'text-muted-foreground' : 'text-foreground')}>
                  {notification.title}
                </span>
                {!notification.isRead && (
                  <span className="inline-flex h-4.5 items-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                    NEW
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{formatTimeAgo(notification.createdAt)}</p>
            </div>
            {!notification.isRead && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                onClick={() => onMarkRead(notification.notificationId)}
                title="Mark as read"
              >
                <Check className="size-3.5" />
              </Button>
            )}
          </div>

          <p className="text-[13px] leading-relaxed text-foreground/80">{notification.body}</p>

          {/* Metadata chips */}
          {(supermarkets.length > 0 || targetPrice != null) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {supermarkets.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                >
                  <Package className="size-2.5" />
                  {s}
                </span>
              ))}
              {targetPrice != null && direction && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium',
                    direction === 'above'
                      ? 'bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400'
                      : 'bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400',
                  )}
                >
                  {direction === 'above' ? '↑' : '↓'} RM{Number(targetPrice).toFixed(2)}
                  {observedPrice != null && ` → RM${Number(observedPrice).toFixed(2)}`}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useNotifications({ page, limit: 20 });
  const { data: unreadData } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);
  const unreadCount = unreadData?.unreadCount ?? 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Notifications</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} unread`
              : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          >
            <CheckCheck className="size-3.5" />
            Mark all read
          </Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-22 w-full rounded-xl" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
            <BellOff className="size-5 text-muted-foreground" />
          </div>
          <h2 className="text-sm font-semibold">No notifications yet</h2>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            When your price alerts are triggered, you&apos;ll see them here.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {notifications.map((n) => (
              <NotificationItem
                key={n.notificationId}
                notification={n}
                onMarkRead={(id) => markRead.mutate(id)}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
