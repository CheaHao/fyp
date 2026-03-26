'use client';

import type { LucideIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type ConsumerStatTone = 'primary' | 'mint' | 'amber' | 'sky' | 'rose';

const statToneClasses: Record<ConsumerStatTone, string> = {
  primary:
    'bg-primary/10 text-primary ring-primary/15 dark:bg-primary/15 dark:text-primary-foreground',
  mint: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-700 ring-amber-500/15 dark:text-amber-300',
  sky: 'bg-sky-500/10 text-sky-700 ring-sky-500/15 dark:text-sky-300',
  rose: 'bg-rose-500/10 text-rose-700 ring-rose-500/15 dark:text-rose-300',
};

export interface ConsumerPageStat {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: ConsumerStatTone;
}

interface ConsumerPageHeaderProps {
  badge?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  stats?: ConsumerPageStat[];
  children?: React.ReactNode;
  className?: string;
}

interface ConsumerSectionProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function ConsumerPageHeader({
  badge,
  title,
  description,
  actions,
  stats = [],
  children,
  className,
}: ConsumerPageHeaderProps) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/80 px-5 py-6 shadow-[0_24px_80px_-36px_rgba(15,23,42,0.38)] backdrop-blur-xl dark:border-white/10 dark:bg-white/6 sm:px-7 sm:py-7',
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(circle_at_top_right,_rgba(234,88,12,0.16),_transparent_45%),radial-gradient(circle_at_80%_50%,_rgba(14,165,233,0.12),_transparent_34%),radial-gradient(circle_at_60%_100%,_rgba(34,197,94,0.12),_transparent_30%)]" />
      <div className="relative flex flex-col gap-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            {badge ? (
              <Badge
                variant="outline"
                className="w-fit rounded-full border-primary/20 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-primary"
              >
                {badge}
              </Badge>
            ) : null}
            <div className="space-y-2">
              <h1 className="font-display max-w-3xl text-3xl leading-tight text-balance sm:text-4xl">
                {title}
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                {description}
              </p>
            </div>
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div>
          ) : null}
        </div>

        {stats.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              const tone = stat.tone ?? 'primary';

              return (
                <div
                  key={`${stat.label}-${stat.value}`}
                  className="rounded-[1.5rem] border border-white/65 bg-white/70 p-4 shadow-sm ring-1 ring-black/4 backdrop-blur dark:border-white/10 dark:bg-white/6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                        {stat.label}
                      </p>
                      <p className="text-2xl font-semibold tracking-tight">{stat.value}</p>
                    </div>
                    {Icon ? (
                      <div
                        className={cn(
                          'flex size-10 items-center justify-center rounded-2xl ring-1',
                          statToneClasses[tone],
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                    ) : null}
                  </div>
                  {stat.hint ? (
                    <p className="mt-3 text-xs leading-5 text-muted-foreground">{stat.hint}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {children ? <div>{children}</div> : null}
      </div>
    </section>
  );
}

export function ConsumerSection({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: ConsumerSectionProps) {
  return (
    <Card
      className={cn(
        'rounded-[1.75rem] border-white/70 bg-white/82 shadow-[0_18px_54px_-38px_rgba(15,23,42,0.42)] backdrop-blur dark:border-white/10 dark:bg-white/5',
        className,
      )}
    >
      {(title || description || action) && (
        <div className="flex flex-col gap-3 border-b border-black/5 px-5 py-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div className="space-y-1">
            {title ? <h2 className="text-lg font-semibold tracking-tight">{title}</h2> : null}
            {description ? (
              <p className="text-sm leading-6 text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex items-center gap-2">{action}</div> : null}
        </div>
      )}
      <CardContent className={cn('px-5 py-5 sm:px-6 sm:py-6', contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}
