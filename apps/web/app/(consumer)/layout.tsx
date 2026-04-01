'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bell, Menu, Search, ShoppingCart, TrendingDown, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/aid', label: 'Aid' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/alerts', label: 'Alerts' },
];

function ConsumerHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim().length >= 2) {
      router.push(`/browse?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.06)]">
      <div className="mx-auto flex h-[60px] w-full max-w-[1280px] items-center gap-6 px-5 sm:px-8">
        <div className="flex shrink-0 items-center gap-5">
          <Link href="/home" className="flex shrink-0 items-center gap-2">
            <TrendingDown className="size-[18px] text-primary" />
            <span className="font-sans text-sm font-semibold tracking-tight text-slate-900">
              ValueTrack
            </span>
          </Link>

          <nav className="hidden items-center gap-[18px] lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href + link.label}
                href={link.href}
                className={cn(
                  'inline-flex items-center gap-0.5 text-[13px] font-medium tracking-tight transition-colors hover:text-slate-900',
                  pathname === link.href ? 'text-slate-900' : 'text-slate-500',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <form onSubmit={handleSearch} className="hidden flex-1 justify-center lg:flex">
          <div className="relative w-full max-w-[480px]">
            <input
              type="text"
              placeholder="Search Product"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-full border border-slate-200 bg-white px-4 pr-10 text-[13px] text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-slate-300 focus:ring-1 focus:ring-slate-200"
            />
            <Search className="absolute right-3 top-1/2 size-[15px] -translate-y-1/2 text-slate-400" />
          </div>
        </form>

        <div className="hidden items-center gap-1 lg:flex">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <Link href="/carts">
              <ShoppingCart className="size-[15px]" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <Link href="/notifications">
              <Bell className="size-[15px]" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <Link href="/profile">
              <UserRound className="size-[15px]" />
            </Link>
          </Button>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="ml-auto h-9 w-9 rounded-full text-slate-700 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-slate-200/80 bg-white px-4 pb-4 pt-3 lg:hidden">
          <form onSubmit={handleSearch} className="mb-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search Product"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-full border border-slate-200 bg-slate-50 px-4 pr-10 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-primary/30 focus:bg-white focus:ring-2 focus:ring-primary/10"
              />
              <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            </div>
          </form>
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href + link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-slate-100',
                  pathname === link.href ? 'bg-slate-100 text-slate-900' : 'text-slate-600',
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/carts"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              Cart
            </Link>
            <Link
              href="/notifications"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              Notifications
            </Link>
            <Link
              href="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              Profile
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

function ConsumerFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <Link href="/home" className="flex items-center gap-2">
              <TrendingDown className="size-5 text-primary" />
              <span className="font-display text-base font-semibold">ValueTrack</span>
            </Link>
            <p className="mt-2 text-sm text-muted-foreground">
              Compare grocery prices across Malaysian supermarkets. Save more on every shop.
            </p>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Explore</h4>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/browse" className="hover:text-foreground">
                  Browse Products
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-foreground">
                  Categories
                </Link>
              </li>
              <li>
                <Link href="/deals" className="hover:text-foreground">
                  Best Deals
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Account</h4>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/carts" className="hover:text-foreground">
                  My Cart
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-foreground">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Data Sources</h4>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li className="hover:text-foreground">OpenDOSM</li>
              <li className="hover:text-foreground">KPDN Malaysia</li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} ValueTrack. Prices are indicative and may differ
          in-store.
        </div>
      </div>
    </footer>
  );
}

export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <ConsumerHeader />
      <main className="flex-1">{children}</main>
      <ConsumerFooter />
    </div>
  );
}
