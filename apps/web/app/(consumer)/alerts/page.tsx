'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, BellOff, Plus, Sparkles, Trash2 } from 'lucide-react';

import { AlertForm } from '@/components/consumer/alert-form';
import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAlertRules,
  useCreateAlertRule,
  useDeleteAlertRule,
  useUpdateAlertRule,
} from '@/hooks/use-alerts';
import { formatNumber, formatPrice } from '@/lib/utils';
import type { CreateAlertRuleInput } from '@/types';

export default function AlertsPage() {
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading } = useAlertRules({ page, limit: 20 });
  const createAlert = useCreateAlertRule();
  const updateAlert = useUpdateAlertRule();
  const deleteAlert = useDeleteAlertRule();

  const rules = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);
  const active = rules.filter((rule) => rule.isActive).length;
  const triggered = rules.filter((rule) => rule.lastTriggeredAt).length;

  const toggleActive = (ruleId: string, isActive: boolean) => {
    updateAlert.mutate({ id: ruleId, data: { isActive: !isActive } });
  };

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Price alerts"
        title="Keep a polished watchlist"
        description="Alerts are now easier to scan and manage. Review active rules, pause them when your basket changes, and jump into detail pages from a cleaner watchlist."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="lg">
                <Plus className="size-4" />
                New alert
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Create price alert</DialogTitle>
              </DialogHeader>
              <AlertForm
                mode="create"
                isPending={createAlert.isPending}
                onSubmit={(formData) =>
                  createAlert.mutate(formData as CreateAlertRuleInput, {
                    onSuccess: () => setCreateOpen(false),
                  })
                }
                onCancel={() => setCreateOpen(false)}
              />
            </DialogContent>
          </Dialog>
        }
        stats={[
          {
            label: 'Total alerts',
            value: formatNumber(total),
            hint: 'Every watch rule currently saved in your account.',
            icon: Bell,
            tone: 'primary',
          },
          {
            label: 'Active now',
            value: formatNumber(active),
            hint: 'Rules that will trigger when pricing matches your condition.',
            icon: Sparkles,
            tone: 'mint',
          },
          {
            label: 'Recently triggered',
            value: formatNumber(triggered),
            hint: 'Rules with at least one trigger on record.',
            icon: BellOff,
            tone: 'amber',
          },
        ]}
      >
        <div className="rounded-[1.5rem] border border-white/70 bg-white/72 p-4 text-sm leading-6 text-muted-foreground dark:border-white/10 dark:bg-white/6">
          Set lower targets for staples you can wait on, and use higher-threshold alerts only for
          products where sudden price increases matter to your weekly budget.
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title="Your watchlist"
        description="A more visual overview of every product you’re tracking."
      >
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-[1.5rem]" />
            ))}
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <Bell className="size-7 text-muted-foreground/70" />
            </div>
            <p className="mt-5 text-lg font-semibold">No alerts yet</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Add a watch rule to be notified when an important product price moves.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rules.map((rule) => (
              <Card
                key={rule.alertRuleId}
                className="group rounded-[1.6rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6"
              >
                <CardContent className="py-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <Link href={`/alerts/${rule.alertRuleId}`} className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold">{rule.productName ?? 'Unknown product'}</p>
                        <Badge
                          variant={rule.isActive ? 'default' : 'secondary'}
                          className="rounded-full text-[10px] uppercase"
                        >
                          {rule.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-[1rem] bg-muted/45 px-3 py-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                            Target
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {rule.direction === 'BELOW' ? 'Below' : 'Above'}{' '}
                            {formatPrice(Number(rule.targetPrice))}
                          </p>
                        </div>
                        <div className="rounded-[1rem] bg-muted/45 px-3 py-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                            Last trigger
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {rule.lastTriggeredAt
                              ? new Date(rule.lastTriggeredAt).toLocaleDateString('en-MY')
                              : 'Not triggered yet'}
                          </p>
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleActive(rule.alertRuleId, rule.isActive)}
                        disabled={updateAlert.isPending}
                      >
                        {rule.isActive ? (
                          <>
                            <BellOff className="size-3.5" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Bell className="size-3.5" />
                            Resume
                          </>
                        )}
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon-sm" className="rounded-full">
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete alert?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently remove this price alert.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteAlert.mutate(rule.alertRuleId)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {totalPages > 1 ? (
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </ConsumerSection>
    </div>
  );
}
