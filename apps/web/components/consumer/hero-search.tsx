'use client';

import Link from 'next/link';
import { ArrowRight, Bell, HeartHandshake, Search, ShoppingBag } from 'lucide-react';

const quickLinks = [
  {
    href: '/alerts',
    label: 'Price alerts',
    description: 'Track price drops on essentials',
    icon: Bell,
  },
  {
    href: '/aid',
    label: 'Aid-ready items',
    description: 'Browse eligible products faster',
    icon: HeartHandshake,
  },
  {
    href: '/carts',
    label: 'Shopping carts',
    description: 'Build and compare your basket',
    icon: ShoppingBag,
  },
] as const;

export function HeroSearch() {
  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-border bg-[linear-gradient(135deg,#ffffff_0%,#f7faf8_55%,#f3f7f5_100%)] p-5 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.18)] sm:p-7">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-2/5 bg-[radial-gradient(circle_at_top_right,rgba(43,138,62,0.12),transparent_52%),radial-gradient(circle_at_80%_60%,rgba(148,163,184,0.12),transparent_38%)]" />

      <div className="relative grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.85fr)]">
        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Grocery discovery
            </p>
            <div className="space-y-2">
              <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Compare smarter, spend better, and find the right products faster.
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                Search products across stores, move into categories quickly, and jump into the
                tools that help you plan the next basket with more confidence.
              </p>
            </div>
          </div>

          <Link
            href="/search"
            className="group flex items-center gap-3 rounded-[1.35rem] border border-border bg-background px-4 py-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Search className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-medium text-foreground">
                Search products, brands, and grocery staples
              </p>
              <p className="text-sm text-muted-foreground">
                Start with rice, milk, eggs, detergent, or a category
              </p>
            </div>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="rounded-[1.75rem] border border-border/80 bg-background/88 p-5 shadow-sm">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Start from what matters most</p>
              <p className="text-sm leading-6 text-muted-foreground">
                Jump into the parts of ValueTrack that help you discover, compare, and plan.
              </p>
            </div>

            <div className="space-y-2.5">
              {quickLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-all hover:border-primary/25 hover:bg-background focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <link.icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{link.label}</p>
                    <p className="text-xs text-muted-foreground">{link.description}</p>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
