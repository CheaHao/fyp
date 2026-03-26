'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Sparkles } from 'lucide-react';

import { UserMenu } from '@/components/consumer/user-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { consumerNavItems, isConsumerRouteActive } from './navigation';

export function ConsumerSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] lg:flex lg:flex-col">
      <div className="flex h-full flex-col overflow-hidden rounded-[2rem] border border-white/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(255,255,255,0.74))] p-4 shadow-[0_28px_90px_-44px_rgba(15,23,42,0.5)] backdrop-blur-xl dark:border-white/10 dark:bg-[linear-gradient(180deg,rgba(15,23,42,0.72),rgba(15,23,42,0.48))]">
        <div className="space-y-4 border-b border-black/6 px-2 pb-4 dark:border-white/10">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-[1.35rem] bg-[linear-gradient(135deg,hsl(var(--primary)),hsl(var(--primary))/0.72)] text-primary-foreground shadow-lg shadow-primary/20">
              <span className="font-display text-xl font-semibold">V</span>
            </div>
            <div>
              <p className="font-display text-xl leading-none">ValueTrack</p>
              <p className="mt-1 text-xs uppercase tracking-[0.24em] text-muted-foreground">
                Consumer view
              </p>
            </div>
          </Link>

          <div className="rounded-[1.5rem] border border-white/70 bg-white/80 p-4 shadow-sm dark:border-white/10 dark:bg-white/6">
            <Badge
              variant="outline"
              className="rounded-full border-primary/20 bg-primary/8 px-2.5 py-1 text-[10px] uppercase tracking-[0.2em] text-primary"
            >
              Daily focus
            </Badge>
            <p className="mt-3 text-sm font-medium leading-6">
              Build a cart, compare stores, then turn the cheapest finds into alerts.
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              The layout is optimized to help shoppers move from discovery to savings faster.
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-5">
          {consumerNavItems.map((item) => {
            const isActive = isConsumerRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'group flex items-start gap-3 rounded-[1.35rem] px-3 py-3 transition-all',
                  isActive
                    ? 'bg-foreground text-background shadow-lg shadow-primary/10'
                    : 'text-muted-foreground hover:bg-white/70 hover:text-foreground dark:hover:bg-white/8',
                )}
              >
                <div
                  className={cn(
                    'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl transition-colors',
                    isActive
                      ? 'bg-white/12 text-white'
                      : 'bg-primary/8 text-primary dark:bg-white/8 dark:text-white',
                  )}
                >
                  <item.icon className="size-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className={cn('text-sm font-medium', isActive && 'text-white')}>
                    {item.label}
                  </p>
                  <p
                    className={cn(
                      'text-xs leading-5 text-muted-foreground transition-colors',
                      isActive && 'text-white/70',
                    )}
                  >
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-4 border-t border-black/6 px-2 pt-4 dark:border-white/10">
          <div className="rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(234,88,12,0.12),rgba(14,165,233,0.12))] p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-primary" />
              Savings shortcut
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Jump straight into price comparison or browse the store map from here.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" asChild>
                <Link href="/search">Search</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/stores">
                  <Compass className="size-3.5" />
                  Map
                </Link>
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-[1.5rem] border border-white/70 bg-white/78 px-3 py-3 dark:border-white/10 dark:bg-white/6">
            <div>
              <p className="text-sm font-medium">Your account</p>
              <p className="text-xs text-muted-foreground">Profile and session controls</p>
            </div>
            <UserMenu />
          </div>
        </div>
      </div>
    </aside>
  );
}
