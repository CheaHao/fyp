'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Bell, BellOff, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import {
  useAlertRules,
  useCreateAlertRule,
  useUpdateAlertRule,
  useDeleteAlertRule,
} from '@/hooks/use-alerts';
import { AlertForm } from '@/components/consumer/alert-form';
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

  const toggleActive = (ruleId: string, isActive: boolean) => {
    updateAlert.mutate({ id: ruleId, data: { isActive: !isActive } });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Price Alerts</h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">
            Get notified when prices change
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="size-4 mr-1.5" />
              New Alert
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Price Alert</DialogTitle>
            </DialogHeader>
            <AlertForm
              mode="create"
              isPending={createAlert.isPending}
              onSubmit={(data) =>
                createAlert.mutate(data as CreateAlertRuleInput, {
                  onSuccess: () => setCreateOpen(false),
                })
              }
              onCancel={() => setCreateOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : rules.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
            <Bell className="size-7 text-muted-foreground/60" />
          </div>
          <p className="mt-4 font-medium text-foreground">No alerts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Set up price alerts to track your favourite products.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => (
            <Card
              key={rule.alertRuleId}
              className="group rounded-2xl shadow-sm hover:shadow-md transition-all"
            >
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <Link href={`/alerts/${rule.alertRuleId}`} className="flex-1 min-w-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">
                          {rule.productName ?? 'Unknown product'}
                        </p>
                        <Badge
                          variant={rule.isActive ? 'default' : 'secondary'}
                          className="text-[10px]"
                        >
                          {rule.isActive ? 'Active' : 'Paused'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Alert when price {rule.direction === 'BELOW' ? 'drops below' : 'goes above'}{' '}
                        <span className="font-medium">RM{Number(rule.targetPrice).toFixed(2)}</span>
                        {rule.lastTriggeredAt && (
                          <>
                            {' · '}
                            Last triggered{' '}
                            {new Date(rule.lastTriggeredAt).toLocaleDateString('en-MY')}
                          </>
                        )}
                      </p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => toggleActive(rule.alertRuleId, rule.isActive)}
                      disabled={updateAlert.isPending}
                    >
                      {rule.isActive ? (
                        <BellOff className="size-4 text-muted-foreground" />
                      ) : (
                        <Bell className="size-4 text-muted-foreground" />
                      )}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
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

          {totalPages > 1 && (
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
          )}
        </div>
      )}
    </div>
  );
}
