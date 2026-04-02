'use client';

import { useState } from 'react';
import { BellOff, Package, Pencil, Trash2 } from 'lucide-react';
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
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAlertRules, useDeleteAlertRule, useUpdateAlertRule } from '@/hooks/use-alerts';
import { useProductsByIds } from '@/hooks/use-products';
import { formatPrice } from '@/lib/utils';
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

export default function AlertsPage() {
  const { data, isLoading } = useAlertRules({ page: 1, limit: 100 });
  const updateRule = useUpdateAlertRule();
  const deleteRule = useDeleteAlertRule();
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [deletingRule, setDeletingRule] = useState<AlertRule | null>(null);

  const rules = data?.data ?? [];
  const productIds = rules.map((rule) => rule.productId);
  const { data: productsById } = useProductsByIds(productIds);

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
            <Button type="button" onClick={() => setCreateDialogOpen(true)}>
              Create Alert
            </Button>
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
              <Button type="button" className="mt-4" onClick={() => setCreateDialogOpen(true)}>
                Create Alert
              </Button>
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
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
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
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggle(rule)}
                          disabled={updateRule.isPending}
                        >
                          {rule.isActive ? 'Pause' : 'Resume'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingRule(rule)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeletingRule(rule)}
                          disabled={deleteRule.isPending}
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <PriceAlertDialog
        key={`create-alert-${isCreateDialogOpen ? 'open' : 'closed'}`}
        open={isCreateDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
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
