'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useAlertRule, useAlertEvents, useUpdateAlertRule } from '@/hooks/use-alerts';
import { AlertForm } from '@/components/consumer/alert-form';
import type { UpdateAlertRuleInput } from '@/types';

export default function AlertDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [editOpen, setEditOpen] = useState(false);
  const [eventsPage, setEventsPage] = useState(1);
  const { data: ruleRes, isLoading: ruleLoading } = useAlertRule(id);
  const { data: eventsRes, isLoading: eventsLoading } = useAlertEvents(id, {
    page: eventsPage,
    limit: 20,
  });
  const updateAlert = useUpdateAlertRule();

  const rule = ruleRes?.data;
  const events = eventsRes?.data ?? [];
  const eventsTotal = eventsRes?.total ?? 0;
  const eventsTotalPages = Math.ceil(eventsTotal / 20);

  if (ruleLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!rule) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Alert not found</p>
        <Link href="/alerts" className="text-sm text-primary hover:underline mt-2 inline-block">
          Back to alerts
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/alerts"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to alerts
      </Link>

      {/* Rule info */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg md:text-xl">
              {rule.productName ?? 'Unknown product'}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant={rule.isActive ? 'default' : 'secondary'}>
                {rule.isActive ? 'Active' : 'Paused'}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {rule.direction === 'BELOW' ? 'Drops below' : 'Goes above'} RM
                {Number(rule.targetPrice).toFixed(2)}
              </span>
            </div>
          </div>
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                Edit
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Edit Alert</DialogTitle>
              </DialogHeader>
              <AlertForm
                mode="edit"
                initialData={{
                  targetPrice: Number(rule.targetPrice),
                  direction: rule.direction,
                  cooldownMinutes: rule.cooldownMinutes ?? 60,
                }}
                isPending={updateAlert.isPending}
                onSubmit={(data) =>
                  updateAlert.mutate(
                    { id: rule.alertRuleId, data: data as UpdateAlertRuleInput },
                    { onSuccess: () => setEditOpen(false) },
                  )
                }
                onCancel={() => setEditOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div>
              <p className="text-muted-foreground text-xs">Cooldown</p>
              <p className="font-medium">{rule.cooldownMinutes ?? 0} minutes</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Created</p>
              <p className="font-medium">{new Date(rule.createdAt).toLocaleDateString('en-MY')}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Last Triggered</p>
              <p className="font-medium">
                {rule.lastTriggeredAt
                  ? new Date(rule.lastTriggeredAt).toLocaleDateString('en-MY')
                  : 'Never'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Events */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Alert History</CardTitle>
        </CardHeader>
        <CardContent>
          {eventsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No alerts triggered yet
            </p>
          ) : (
            <div className="space-y-2">
              {events.map((event) => (
                <div
                  key={event.alertEventId}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <Clock className="size-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm">
                        Price was{' '}
                        <span className="font-semibold">
                          RM{Number(event.actualPrice).toFixed(2)}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(event.createdAt).toLocaleString('en-MY')}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    {event.status}
                  </Badge>
                </div>
              ))}

              {eventsTotalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={eventsPage <= 1}
                    onClick={() => setEventsPage(eventsPage - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Page {eventsPage} of {eventsTotalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={eventsPage >= eventsTotalPages}
                    onClick={() => setEventsPage(eventsPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
