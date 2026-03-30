'use client';

import Link from 'next/link';
import { Bell, Search, ShoppingBag } from 'lucide-react';

import { UserMenu } from '@/components/consumer/user-menu';
import { Button } from '@/components/ui/button';
import { useCarts } from '@/hooks/use-carts';

export function ConsumerNavbar() {
  const { data: cartsData } = useCarts({ limit: 100 });
  const cartCount = cartsData?.total ?? 0;

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-3 rounded-2xl border border-transparent px-1 py-1 transition-colors hover:border-border hover:bg-card"
        >
          <div className="flex size-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--primary))_0%,color-mix(in_srgb,hsl(var(--primary))_72%,white)_100%)] text-sm font-bold text-primary-foreground shadow-sm">
            VT
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight">ValueTrack</p>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Smarter grocery planning for every basket
            </p>
          </div>
        </Link>

        <Link
          href="/search"
          className="hidden min-w-0 flex-1 items-center gap-3 rounded-full border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm transition-all hover:border-primary/25 hover:bg-background hover:text-foreground lg:flex"
        >
          <Search className="size-4 shrink-0" />
          <span className="truncate">Search products, categories, or grocery essentials</span>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-2 rounded-full border border-border bg-card p-1.5 shadow-sm">
          <Button variant="ghost" size="icon" asChild className="rounded-full">
            <Link href="/search" aria-label="Search products">
              <Search className="size-5" />
            </Link>
          </Button>

          <Button variant="ghost" size="icon" asChild className="relative rounded-full">
            <Link href="/carts" aria-label="Shopping plans">
              <ShoppingBag className="size-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>
          </Button>

          <Button variant="ghost" size="icon" asChild className="rounded-full">
            <Link href="/notifications" aria-label="Notifications">
              <Bell className="size-5" />
            </Link>
          </Button>

          <div className="pl-1">
            <UserMenu variant="navbar" />
          </div>
        </div>
      </div>
    </header>
  );
}
