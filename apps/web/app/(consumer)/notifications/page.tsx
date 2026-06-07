'use client';

import { useState } from 'react';
import { BellOff, Check, CheckCheck, Package, Store, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/use-notifications';
import { useProductsByIds } from '@/hooks/use-products';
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
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
}

function NotificationItem({
  notification,
  imageUrl,
  onMarkRead,
}: {
  notification: Notification;
  imageUrl?: string | null;
  onMarkRead: (id: string) => void;
}) {
  const metadata = notification.metadata as Record<string, unknown> | null;
  const supermarkets = (metadata?.supermarkets as string[]) ?? [];
  const direction = (metadata?.direction as string | undefined)?.toLowerCase();
  const targetPrice = metadata?.targetPrice as number | undefined;
  const observedPrice = metadata?.observedPrice as number | undefined;
  const isRead = notification.isRead;
  const isPriceDrop = direction === 'below';

  return (
    <article
      className={cn(
        'group relative flex items-start gap-4 rounded-2xl border p-4 transition-all duration-200',
        isRead
          ? 'border-border/50 bg-card hover:border-border hover:shadow-sm'
          : 'border-emerald-200/80 bg-linear-to-r from-emerald-50/60 to-white shadow-sm hover:shadow-md dark:border-emerald-800/40 dark:from-emerald-950/20 dark:to-card',
      )}
    >
      {/* Unread dot */}
      {!isRead && (
        <span className="absolute top-4 right-4 size-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]" />
      )}

      {/* Product image / icon */}
      <div className="relative shrink-0">
        <div className="flex size-12 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted">
          {imageUrl ? (
            <img src={imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <Package className="size-5 text-muted-foreground" />
          )}
        </div>
        {/* Direction badge overlay */}
        {!isRead && (
          <span
            className={cn(
              'absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full shadow-sm',
              isPriceDrop
                ? 'bg-emerald-500'
                : 'bg-amber-500',
            )}
          >
            {isPriceDrop
              ? <TrendingDown className="size-3 text-white" />
              : <TrendingUp className="size-3 text-white" />}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-6">
          <p
            className={cn(
              'text-sm leading-snug',
              isRead ? 'text-muted-foreground' : 'font-medium text-foreground',
            )}
          >
            {notification.body}
          </p>
          {!isRead && (
            <button
              type="button"
              onClick={() => onMarkRead(notification.notificationId)}
              title="Mark as read"
              className="mt-0.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <Check className="size-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>

        {/* Pills row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{formatTimeAgo(notification.createdAt)}</span>

          {supermarkets.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
            >
              <Store className="size-2.5" />
              {s}
            </span>
          ))}

          {targetPrice != null && direction && observedPrice != null && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                isPriceDrop
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
              )}
            >
              RM{Number(observedPrice).toFixed(2)}
              <span className="font-normal opacity-60">target RM{Number(targetPrice).toFixed(2)}</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function SkeletonItem() {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border/50 bg-card p-4">
      <Skeleton className="size-10 shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4 rounded" />
        <Skeleton className="h-3 w-1/2 rounded" />
      </div>
    </div>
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

  // Fetch product images for notifications that don't already have imageUrl in metadata
  const productIds = notifications
    .filter((n) => {
      const m = n.metadata as Record<string, unknown> | null;
      return m?.productId && !m?.imageUrl;
    })
    .map((n) => (n.metadata as Record<string, unknown>).productId as string);
  const { data: productsById } = useProductsByIds(productIds);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unreadCount > 0 ? (
              <span>
                <span className="font-semibold text-emerald-600">{unreadCount} unread</span>
                {total > unreadCount && ` · ${total} total`}
              </span>
            ) : (
              'All caught up'
            )}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2 rounded-full text-xs"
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
          <SkeletonItem />
          <SkeletonItem />
          <SkeletonItem />
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-20 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
            <BellOff className="size-6 text-muted-foreground" />
          </div>
          <h2 className="text-base font-semibold">No notifications yet</h2>
          <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
            When your price alerts trigger, you&apos;ll see them here.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {notifications.map((n) => {
              const m = n.metadata as Record<string, unknown> | null;
              const imageUrl = (m?.imageUrl as string | undefined)
                ?? (m?.productId ? productsById?.get(m.productId as string)?.imageUrl : null);
              return (
                <NotificationItem
                  key={n.notificationId}
                  notification={n}
                  imageUrl={imageUrl}
                  onMarkRead={(id) => markRead.mutate(id)}
                />
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-full px-4 text-xs"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-full px-4 text-xs"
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
