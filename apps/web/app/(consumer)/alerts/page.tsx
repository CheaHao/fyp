'use client';

import { useState } from 'react';
import { Bell, BellOff, Clock, History, Package, Pause, Play, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { PriceAlertDialog, normalizeAlertDirection } from '@/components/consumer/price-alert-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAlertEvents,
  useAlertRules,
  useDeleteAlertRule,
  useUpdateAlertRule,
} from '@/hooks/use-alerts';
import { useProductsByIds } from '@/hooks/use-products';
import { cn, formatPrice } from '@/lib/utils';
import type { AlertEvent, AlertRule } from '@/types';

function formatCooldown(minutes: number) {
  if (minutes < 60) return `${minutes}m cooldown`;
  if (minutes % 60 === 0) {
    const h = minutes / 60;
    return `${h}h cooldown`;
  }
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m cooldown`;
}

function formatCreatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

function resolveTargetPrice(value: number | string) {
  if (typeof value === 'number') return value;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolveEventPrice(event: AlertEvent): number | null {
  const raw = event.observedPrice;
  if (raw == null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const parsed = Number.parseFloat(String(raw));
  return Number.isFinite(parsed) ? parsed : null;
}

function resolveEventTimestamp(event: AlertEvent): string | null {
  return event.triggeredAt ?? null;
}

function formatEventDate(value: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SkeletonCard() {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border/50 bg-card p-4">
      <Skeleton className="size-14 shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/3 rounded" />
        <Skeleton className="h-3 w-1/3 rounded" />
        <Skeleton className="h-3 w-1/4 rounded" />
      </div>
      <Skeleton className="size-10 shrink-0 rounded-full" />
    </div>
  );
}

export default function AlertsPage() {
  const { data, isLoading } = useAlertRules({ page: 1, limit: 100 });
  const updateRule = useUpdateAlertRule();
  const deleteRule = useDeleteAlertRule();
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [deletingRule, setDeletingRule] = useState<AlertRule | null>(null);
  const [historyRule, setHistoryRule] = useState<AlertRule | null>(null);

  const rules = data?.data ?? [];
  const productIds = rules.map((rule) => rule.productId);
  const { data: productsById } = useProductsByIds(productIds);
  const { data: historyEventsData, isLoading: isHistoryLoading } = useAlertEvents(
    historyRule?.alertRuleId ?? '',
    { page: 1, limit: 100 },
  );
  const historyEvents = historyEventsData?.data ?? [];

  const activeCount = rules.filter((r) => r.isActive).length;
  const pausedCount = rules.length - activeCount;

  async function handleToggle(rule: AlertRule) {
    try {
      await updateRule.mutateAsync({ id: rule.alertRuleId, data: { isActive: !rule.isActive } });
      toast.success(rule.isActive ? 'Alert paused' : 'Alert resumed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update alert');
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingRule) return;
    try {
      await deleteRule.mutateAsync(deletingRule.alertRuleId);
      toast.success('Alert deleted');
      setDeletingRule(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete alert');
    }
  }

  const historyProduct = historyRule ? productsById.get(historyRule.productId) : undefined;
  const historyProductName =
    historyRule?.productName ?? historyRule?.product?.name ?? historyProduct?.name ?? 'Alert History';
  const historyTargetPrice = historyRule ? resolveTargetPrice(historyRule.targetPrice) : null;
  const historyDirection = historyRule ? normalizeAlertDirection(historyRule.direction) : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Price Alerts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Get notified when prices move on products you care about.
        </p>
        {rules.length > 0 && (
          <div className="mt-3 flex items-center gap-3">
            {activeCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {activeCount} active
              </span>
            )}
            {pausedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                {pausedCount} paused
              </span>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : rules.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-20 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
            <BellOff className="size-6 text-muted-foreground" />
          </div>
          <h2 className="text-base font-semibold">No price alerts</h2>
          <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
            Set a target price on any product and we&apos;ll notify you when it&apos;s hit.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => {
            const normalizedDirection = normalizeAlertDirection(rule.direction);
            const targetPrice = resolveTargetPrice(rule.targetPrice);
            const product = productsById.get(rule.productId);
            const productName = rule.productName ?? rule.product?.name ?? product?.name ?? 'Product';
            const productImage = rule.product?.imageUrl ?? product?.imageUrl ?? null;
            const isDropAlert = normalizedDirection === 'below';

            return (
              <article
                key={rule.alertRuleId}
                className={cn(
                  'group rounded-2xl border bg-card p-4 transition-all duration-200 hover:shadow-md',
                  rule.isActive
                    ? 'border-border'
                    : 'border-border/50 opacity-70 hover:opacity-100',
                )}
              >
                <div className="flex items-start gap-3">
                  {/* Product image */}
                  <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted">
                    {productImage ? (
                      <img src={productImage} alt={productName} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="size-5 text-muted-foreground" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold text-foreground">
                      {productName}
                    </p>

                    {/* Condition badge */}
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                          isDropAlert
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
                        )}
                      >
                        {isDropAlert
                          ? <TrendingDown className="size-3" />
                          : <TrendingUp className="size-3" />}
                        {isDropAlert ? 'Below' : 'Above'} {formatPrice(targetPrice)}
                      </span>
                    </div>

                    {/* Meta row */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatCooldown(rule.cooldownMinutes)}
                      </span>
                      <span>·</span>
                      <span>Since {formatCreatedDate(rule.createdAt)}</span>
                      <button
                        type="button"
                        onClick={() => setHistoryRule(rule)}
                        className="inline-flex items-center gap-1 font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                      >
                        <History className="size-3" />
                        History
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {/* Toggle */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.isActive}
                      aria-label={rule.isActive ? 'Pause alert' : 'Resume alert'}
                      onClick={() => handleToggle(rule)}
                      disabled={updateRule.isPending}
                      title={rule.isActive ? 'Pause' : 'Resume'}
                      className={cn(
                        'flex size-8 items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-50',
                        rule.isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-emerald-900/20 dark:text-emerald-400'
                          : 'border-border bg-muted text-muted-foreground hover:bg-muted/80',
                      )}
                    >
                      {rule.isActive ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    </button>

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => setEditingRule(rule)}
                      disabled={updateRule.isPending || deleteRule.isPending}
                      className="flex h-8 items-center justify-center rounded-full border border-border bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/80 disabled:pointer-events-none disabled:opacity-50"
                    >
                      Edit
                    </button>

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => setDeletingRule(rule)}
                      disabled={deleteRule.isPending}
                      aria-label="Delete alert"
                      className="flex size-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 transition-colors hover:bg-rose-100 disabled:pointer-events-none disabled:opacity-50 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-400"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* History dialog */}
      <Dialog open={!!historyRule} onOpenChange={(open) => { if (!open) setHistoryRule(null); }}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-lg p-0">
          <DialogHeader className="border-b px-5 pb-4 pt-5">
            <DialogTitle className="pr-8 text-base">{historyProductName}</DialogTitle>
            {historyTargetPrice != null && historyDirection && (
              <DialogDescription className="text-xs">
                {historyDirection === 'below' ? 'Notify below' : 'Notify above'}{' '}
                {formatPrice(historyTargetPrice)}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
            {isHistoryLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
            ) : historyEvents.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <Bell className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-3 text-sm font-medium">No events yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Events appear here when the alert triggers.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {historyEvents.map((event) => {
                  const eventPrice = resolveEventPrice(event);
                  const eventTime = formatEventDate(resolveEventTimestamp(event));
                  const status = (event as AlertEvent & { status?: string }).status;
                  const isSuppressed = status === 'SUPPRESSED';
                  return (
                    <div
                      key={event.alertEventId}
                      className="flex items-center justify-between rounded-xl border border-border/60 bg-card px-3.5 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            isSuppressed ? 'bg-muted-foreground/40' : 'bg-emerald-500',
                          )}
                        />
                        <span className={cn('text-sm font-semibold', isSuppressed ? 'text-muted-foreground' : 'text-foreground')}>
                          {eventPrice != null ? formatPrice(eventPrice) : '—'}
                        </span>
                        {isSuppressed && (
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            suppressed
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">{eventTime}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <PriceAlertDialog
        key={`edit-${editingRule?.alertRuleId ?? 'none'}-${editingRule ? 'open' : 'closed'}`}
        open={!!editingRule}
        onOpenChange={(open) => { if (!open) setEditingRule(null); }}
        editingRule={editingRule}
      />

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deletingRule}
        onOpenChange={(open) => { if (!open && !deleteRule.isPending) setDeletingRule(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete alert?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the alert for{' '}
              <span className="font-medium text-foreground">
                {deletingRule?.productName ?? deletingRule?.product?.name ?? 'this product'}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteRule.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteRule.isPending}
              onClick={handleDeleteConfirm}
            >
              {deleteRule.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
