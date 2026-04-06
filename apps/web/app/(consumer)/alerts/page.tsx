'use client';

import { useState } from 'react';
import { Bell, BellOff, Package, Trash2 } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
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
  const raw = (event as AlertEvent & { observedPrice?: number | string; actualPrice?: number | string })
    .observedPrice ?? (event as AlertEvent & { actualPrice?: number | string }).actualPrice;
  if (raw == null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function resolveEventTimestamp(event: AlertEvent): string | null {
  const raw = (
    event as AlertEvent & { triggeredAt?: string | null; createdAt?: string | null }
  ).triggeredAt ?? event.createdAt;
  return raw ?? null;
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

  async function handleToggle(rule: AlertRule) {
    try {
      await updateRule.mutateAsync({
        id: rule.alertRuleId,
        data: { isActive: !rule.isActive },
      });
      toast.success(rule.isActive ? 'Price alert paused' : 'Price alert resumed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update alert');
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingRule) return;
    try {
      await deleteRule.mutateAsync(deletingRule.alertRuleId);
      toast.success('Price alert deleted');
      setDeletingRule(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove alert');
    }
  }

  const historyProduct = historyRule ? productsById.get(historyRule.productId) : undefined;
  const historyProductName =
    historyRule?.productName ??
    historyRule?.product?.name ??
    historyProduct?.name ??
    'Alert History';
  const historyConditionLabel = historyRule
    ? normalizeAlertDirection(historyRule.direction) === 'below'
      ? `Notify below ${formatPrice(resolveTargetPrice(historyRule.targetPrice))}`
      : `Notify above ${formatPrice(resolveTargetPrice(historyRule.targetPrice))}`
    : null;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_20px_rgba(15,23,42,0.05)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Price Alerts
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Get notified when prices drop on products you care about.
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : rules.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-10 text-center">
              <BellOff className="mx-auto size-10 text-slate-400" />
              <h2 className="mt-3 text-lg font-semibold text-slate-900">No Price Alerts</h2>
              <p className="mt-1 text-sm text-slate-600">
                Get notified when prices drop on products you care about
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {rules.map((rule) => {
                const normalizedDirection = normalizeAlertDirection(rule.direction);
                const targetPrice = resolveTargetPrice(rule.targetPrice);
                const product = productsById.get(rule.productId);
                const productName = rule.productName ?? rule.product?.name ?? product?.name ?? 'Product';
                const productImage = rule.product?.imageUrl ?? product?.imageUrl ?? null;
                const conditionLabel =
                  normalizedDirection === 'below'
                    ? `Notify me below ${formatPrice(targetPrice)}`
                    : `Notify me above ${formatPrice(targetPrice)}`;

                return (
                  <article
                    key={rule.alertRuleId}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)] sm:p-5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setHistoryRule(rule)}
                        className="flex min-w-0 flex-1 items-start gap-3 rounded-xl p-1 -m-1 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                      >
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                          {productImage ? (
                            <img
                              src={productImage}
                              alt={productName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="size-5 text-slate-400" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-semibold text-slate-900 sm:text-base">
                            {productName}
                          </p>
                          <p
                            className={`mt-1 text-sm ${rule.isActive ? 'text-emerald-700' : 'text-slate-500'}`}
                          >
                            {conditionLabel}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Badge variant={rule.isActive ? 'default' : 'outline'}>
                              {rule.isActive ? 'Active' : 'Paused'}
                            </Badge>
                            <p className="text-xs text-slate-500">
                              {formatCooldown(rule.cooldownMinutes)}
                            </p>
                            <p className="text-xs text-slate-500">
                              Created {formatCreatedDate(rule.createdAt)}
                            </p>
                            <p className="text-xs font-medium text-emerald-700">
                              View trigger history
                            </p>
                          </div>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rule.isActive}
                          aria-label={rule.isActive ? 'Pause alert' : 'Resume alert'}
                          className={cn(
                            'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors',
                            rule.isActive
                              ? 'border-emerald-200 bg-emerald-100'
                              : 'border-slate-300 bg-slate-200',
                          )}
                          onClick={() => handleToggle(rule)}
                          disabled={updateRule.isPending}
                        >
                          <span
                            className={cn(
                              'inline-block size-5 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.2)] transition-transform',
                              rule.isActive
                                ? 'translate-x-[1.35rem] bg-emerald-600'
                                : 'translate-x-1 bg-slate-500',
                            )}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRule(rule)}
                          className="inline-flex min-h-[34px] items-center justify-center rounded-full bg-slate-100 px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 disabled:pointer-events-none disabled:opacity-50"
                          disabled={updateRule.isPending || deleteRule.isPending}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRule(rule)}
                          className="inline-flex size-[34px] items-center justify-center rounded-full bg-rose-100 text-rose-600 transition-colors hover:bg-rose-200 disabled:pointer-events-none disabled:opacity-50"
                          disabled={deleteRule.isPending}
                          aria-label="Delete alert"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={!!historyRule}
        onOpenChange={(open) => {
          if (!open) setHistoryRule(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-2xl p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-slate-200 px-5 pt-5 pb-3">
            <DialogTitle className="pr-8 text-lg text-slate-900">{historyProductName}</DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              {historyConditionLabel ?? 'Alert trigger history'}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[70vh] overflow-y-auto px-5 py-4">
            {isHistoryLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : historyEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-10 text-center">
                <Bell className="mx-auto size-10 text-slate-400" />
                <h2 className="mt-3 text-lg font-semibold text-slate-900">No Events Yet</h2>
                <p className="mt-1 text-sm text-slate-600">
                  You&apos;ll see events here when the alert triggers.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {historyEvents.map((event) => {
                  const eventPrice = resolveEventPrice(event);
                  const eventTime = formatEventDate(resolveEventTimestamp(event));
                  return (
                    <article
                      key={event.alertEventId}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-rose-600">
                          {eventPrice != null ? formatPrice(eventPrice) : 'Price unavailable'}
                        </p>
                        <p className="text-xs text-slate-500">{eventTime}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <PriceAlertDialog
        key={`edit-alert-${editingRule?.alertRuleId ?? 'none'}-${editingRule ? 'open' : 'closed'}`}
        open={!!editingRule}
        onOpenChange={(open) => {
          if (!open) setEditingRule(null);
        }}
        editingRule={editingRule}
      />

      <AlertDialog
        open={!!deletingRule}
        onOpenChange={(open) => {
          if (!open && !deleteRule.isPending) {
            setDeletingRule(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Alert</AlertDialogTitle>
            <AlertDialogDescription>
              This alert set will be deleted permanently.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteRule.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteRule.isPending}
              onClick={handleDeleteConfirm}
            >
              {deleteRule.isPending ? 'Removing...' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
