'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAlertRules } from '@/hooks/use-alerts';
import { formatNumber, formatPrice } from '@/lib/utils';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAlertRules({ page, limit: 20 });

  const rules = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  const recentlyTriggered = rules
    .filter((rule) => rule.lastTriggeredAt)
    .sort(
      (left, right) =>
        new Date(right.lastTriggeredAt!).getTime() - new Date(left.lastTriggeredAt!).getTime(),
    );
  const watching = rules.filter((rule) => !rule.lastTriggeredAt);

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Notifications"
        title="A clearer stream of alert activity"
        description="Instead of a flat list, notifications now separate triggered rules from products that are still waiting, making the alert system much easier to scan."
        stats={[
          {
            label: 'Total watch rules',
            value: formatNumber(total),
            hint: 'Every alert available to generate activity.',
            icon: Bell,
            tone: 'primary',
          },
          {
            label: 'Recently triggered',
            value: formatNumber(recentlyTriggered.length),
            hint: 'Rules that have already crossed your target condition.',
            icon: BellRing,
            tone: 'mint',
          },
          {
            label: 'Still watching',
            value: formatNumber(watching.length),
            hint: 'Rules that are active but have not triggered yet.',
            icon: CheckCircle2,
            tone: 'amber',
          },
        ]}
      />

      {isLoading ? (
        <ConsumerSection title="Loading notifications" description="Fetching the latest alert activity.">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-[1.5rem]" />
            ))}
          </div>
        </ConsumerSection>
      ) : rules.length === 0 ? (
        <ConsumerSection title="No notifications yet" description="Set up alerts first to see activity here.">
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <Bell className="size-7 text-muted-foreground/70" />
            </div>
            <p className="mt-5 text-lg font-semibold">No notifications yet</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Set up price alerts to start receiving activity updates here.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-4">
              <Link href="/alerts">Set up alerts</Link>
            </Button>
          </div>
        </ConsumerSection>
      ) : (
        <>
          {recentlyTriggered.length > 0 ? (
            <ConsumerSection
              title="Recently triggered"
              description="Products that crossed one of your alert thresholds."
            >
              <div className="space-y-3">
                {recentlyTriggered.map((rule) => (
                  <Link key={rule.alertRuleId} href={`/alerts/${rule.alertRuleId}`}>
                    <Card className="rounded-[1.5rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6">
                      <CardContent className="py-4">
                        <div className="flex items-center gap-4">
                          <div className="flex size-11 items-center justify-center rounded-[1rem] bg-primary/10 text-primary">
                            <BellRing className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-base font-semibold">{rule.productName ?? 'Product'}</p>
                              <Badge
                                variant={rule.direction === 'BELOW' ? 'default' : 'secondary'}
                                className="rounded-full text-[10px] uppercase"
                              >
                                {rule.direction === 'BELOW' ? (
                                  <TrendingDown className="size-3 mr-1" />
                                ) : (
                                  <TrendingUp className="size-3 mr-1" />
                                )}
                                {rule.direction}
                              </Badge>
                            </div>
                            <p className="text-sm leading-6 text-muted-foreground">
                              Target {formatPrice(Number(rule.targetPrice))} • Triggered{' '}
                              {new Date(rule.lastTriggeredAt!).toLocaleString('en-MY')}
                            </p>
                          </div>
                          {rule.isActive ? (
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                          ) : (
                            <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                              Paused
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </ConsumerSection>
          ) : null}

          {watching.length > 0 ? (
            <ConsumerSection
              title="Still watching"
              description="Alerts that have not triggered yet but remain on your radar."
            >
              <div className="space-y-3">
                {watching.map((rule) => (
                  <Link key={rule.alertRuleId} href={`/alerts/${rule.alertRuleId}`}>
                    <Card className="rounded-[1.5rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6">
                      <CardContent className="py-4">
                        <div className="flex items-center gap-4">
                          <div className="flex size-11 items-center justify-center rounded-[1rem] bg-muted text-muted-foreground">
                            <Bell className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-base font-semibold">{rule.productName ?? 'Product'}</p>
                            <p className="text-sm leading-6 text-muted-foreground">
                              {rule.direction === 'BELOW' ? 'Below' : 'Above'}{' '}
                              {formatPrice(Number(rule.targetPrice))}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className="rounded-full text-[10px] uppercase text-emerald-600"
                          >
                            {rule.isActive ? 'Active' : 'Paused'}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </ConsumerSection>
          ) : null}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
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
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
