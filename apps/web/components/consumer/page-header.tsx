'use client';

import { cn } from '@/lib/utils';

export interface ConsumerPageStat {
  label: string;
  value: string;
  hint?: string;
  icon?: unknown;
  tone?: string;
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
    <section className={cn('space-y-4', className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl space-y-2">
          {badge ? (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              {badge}
            </p>
          ) : null}
          <div className="space-y-1.5">
            <h1 className="max-w-3xl text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              {description}
            </p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      {stats.length > 0 ? (
        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={`${stat.label}-${stat.value}`} className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {stat.label}
              </p>
              <p className="text-2xl font-semibold tracking-tight">{stat.value}</p>
              {stat.hint ? (
                <p className="text-sm leading-5 text-muted-foreground">{stat.hint}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {children ? <div>{children}</div> : null}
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
    <section className={cn('space-y-4', className)}>
      {(title || description || action) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            {title ? <h2 className="text-lg font-semibold tracking-tight">{title}</h2> : null}
            {description ? (
              <p className="text-sm leading-6 text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex items-center gap-2">{action}</div> : null}
        </div>
      )}
      <div className={cn(contentClassName)}>{children}</div>
    </section>
  );
}
