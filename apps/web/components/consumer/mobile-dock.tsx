'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

import { isConsumerRouteActive, mobileDockItems } from './navigation';

export function ConsumerMobileDock() {
  const pathname = usePathname();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 px-4 lg:hidden">
      <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between rounded-[1.75rem] border border-white/75 bg-white/88 px-2 py-2 shadow-[0_28px_80px_-40px_rgba(15,23,42,0.55)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/72">
        {mobileDockItems.map((item) => {
          const isActive = isConsumerRouteActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[1.15rem] px-2 py-2 text-[11px] font-medium transition-all',
                isActive
                  ? 'bg-foreground text-background shadow-lg shadow-primary/15'
                  : 'text-muted-foreground',
              )}
            >
              <item.icon className="size-4" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
