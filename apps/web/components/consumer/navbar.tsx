'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CalendarDays, Search } from 'lucide-react';

import { UserMenu } from '@/components/consumer/user-menu';
import { MobileNav } from '@/components/consumer/mobile-nav';
import { Button } from '@/components/ui/button';

import { consumerNavItems, isConsumerRouteActive } from './navigation';

const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Overview', subtitle: 'Your smartest price moves for today' },
  '/search': { title: 'Explore prices', subtitle: 'Search essentials and compare current deals' },
  '/carts': { title: 'Shopping plans', subtitle: 'Organize baskets and compare total spend' },
  '/spending': { title: 'Spending', subtitle: 'Track household spend and recurring costs' },
  '/alerts': { title: 'Price alerts', subtitle: 'Watch products and react at the right moment' },
  '/aid': { title: 'Aid guide', subtitle: 'Browse programs and budget-friendly recommendations' },
  '/stores': { title: 'Store map', subtitle: 'Move between nearby stores, chains, and routes' },
  '/notifications': { title: 'Notifications', subtitle: 'Recent activity from the products you watch' },
  '/profile': { title: 'Profile', subtitle: 'Account details and workspace preferences' },
};

function getHeaderMeta(pathname: string) {
  const directMatch = Object.entries(routeTitles).find(([route]) =>
    pathname === route || pathname.startsWith(`${route}/`),
  );

  if (directMatch) {
    return directMatch[1];
  }

  const navMatch = consumerNavItems.find((item) => isConsumerRouteActive(pathname, item.href));
  if (navMatch) {
    return { title: navMatch.label, subtitle: navMatch.description };
  }

  return { title: 'Consumer workspace', subtitle: 'Plan better shopping decisions in one place' };
}

export function ConsumerNavbar() {
  const pathname = usePathname();
  const headerMeta = getHeaderMeta(pathname);
  const formattedDate = new Intl.DateTimeFormat('en-MY', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30">
      <div className="rounded-[1.75rem] border border-white/70 bg-white/76 px-4 py-3 shadow-[0_18px_60px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/48 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="lg:hidden">
              <MobileNav />
            </div>
            <Link href="/dashboard" className="flex items-center gap-3 lg:hidden">
              <div className="flex size-10 items-center justify-center rounded-[1.15rem] bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                <span className="font-display text-lg font-semibold">V</span>
              </div>
              <div className="min-w-0">
                <p className="font-display text-lg leading-none">ValueTrack</p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Consumer view
                </p>
              </div>
            </Link>
            <div className="hidden min-w-0 lg:block">
              <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                {formattedDate}
              </p>
              <h2 className="font-display truncate text-2xl leading-tight">{headerMeta.title}</h2>
              <p className="truncate text-sm text-muted-foreground">{headerMeta.subtitle}</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 md:flex">
              <Button variant="outline" size="sm" asChild>
                <Link href="/search">
                  <Search className="size-3.5" />
                  Quick search
                </Link>
              </Button>
              <Button variant="outline" size="icon-sm" asChild>
                <Link href="/notifications" aria-label="Notifications">
                  <Bell className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="hidden items-center gap-2 rounded-full border border-white/60 bg-white/80 px-3 py-2 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/6 md:flex">
              <CalendarDays className="size-3.5" />
              Live consumer workspace
            </div>
            <UserMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
