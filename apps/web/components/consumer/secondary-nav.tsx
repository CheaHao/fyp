'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';
import { consumerNavItems, isConsumerRouteActive } from './navigation';

// Profile is accessible via user-menu; exclude from secondary nav to keep it compact
const secondaryNavItems = consumerNavItems.filter((item) => item.href !== '/profile');

export function SecondaryNav() {
  const pathname = usePathname();

  return (
    <nav className="sticky top-[65px] z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="overflow-x-auto py-3 scrollbar-none">
          <div className="inline-flex min-w-full items-center gap-1 rounded-full border border-border bg-card p-1 shadow-sm">
            {secondaryNavItems.map((item) => {
              const active = isConsumerRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15',
                    active
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-background hover:text-foreground',
                  )}
                >
                  <item.icon className={cn('size-4', active ? 'text-primary' : 'text-current')} />
                  {item.shortLabel}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
