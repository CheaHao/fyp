'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing, TrendingDown, TrendingUp, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAlertRules } from '@/hooks/use-alerts';

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAlertRules({ page, limit: 20 });

  const rules = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  // Show recently triggered alerts as "notifications"
  const recentlyTriggered = rules
    .filter((r) => r.lastTriggeredAt)
    .sort(
      (a, b) => new Date(b.lastTriggeredAt!).getTime() - new Date(a.lastTriggeredAt!).getTime(),
    );

  const neverTriggered = rules.filter((r) => !r.lastTriggeredAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Notifications</h1>
        <p className="text-muted-foreground text-sm md:text-base mt-1">
          Recent price alert activity
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : rules.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
            <Bell className="size-7 text-muted-foreground/60" />
          </div>
          <p className="mt-4 font-medium text-foreground">No notifications yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Set up price alerts to get notified.</p>
          <Link
            href="/alerts"
            className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' mt-4'}
          >
            Set Up Alerts
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {recentlyTriggered.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-medium text-muted-foreground">Recently Triggered</h2>
              {recentlyTriggered.map((rule) => (
                <Link key={rule.alertRuleId} href={`/alerts/${rule.alertRuleId}`}>
                  <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer rounded-2xl shadow-sm">
                    <CardContent className="py-3 flex items-center gap-3">
                      <div className="flex items-center justify-center size-10 rounded-xl bg-primary/10 shrink-0">
                        <BellRing className="size-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            {rule.productName ?? 'Product'}
                          </p>
                          <Badge
                            variant={rule.direction === 'BELOW' ? 'default' : 'secondary'}
                            className="text-[10px] shrink-0"
                          >
                            {rule.direction === 'BELOW' ? (
                              <TrendingDown className="size-3 mr-0.5" />
                            ) : (
                              <TrendingUp className="size-3 mr-0.5" />
                            )}
                            {rule.direction}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Target: RM{Number(rule.targetPrice).toFixed(2)} &middot; Triggered{' '}
                          {new Date(rule.lastTriggeredAt!).toLocaleString('en-MY')}
                        </p>
                      </div>
                      {rule.isActive ? (
                        <CheckCircle2 className="size-4 text-green-600 shrink-0" />
                      ) : (
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Paused
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}

          {neverTriggered.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-medium text-muted-foreground">Watching</h2>
              {neverTriggered.map((rule) => (
                <Link key={rule.alertRuleId} href={`/alerts/${rule.alertRuleId}`}>
                  <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer rounded-2xl shadow-sm">
                    <CardContent className="py-3 flex items-center gap-3">
                      <div className="flex items-center justify-center size-10 rounded-xl bg-muted shrink-0">
                        <Bell className="size-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          {rule.productName ?? 'Product'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {rule.direction === 'BELOW' ? 'Below' : 'Above'} RM
                          {Number(rule.targetPrice).toFixed(2)}
                        </p>
                      </div>
                      {rule.isActive ? (
                        <Badge variant="outline" className="text-[10px] text-green-600 shrink-0">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Paused
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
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
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
