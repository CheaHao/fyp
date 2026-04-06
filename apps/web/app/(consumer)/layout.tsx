'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  Bell,
  LogOut,
  MapPin,
  Menu,
  Search,
  Settings,
  ShoppingCart,
  TrendingDown,
  UserRound,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/components/providers/auth-provider';
import { useCart, useMyCart } from '@/hooks/use-carts';
import { useUnreadNotificationCount } from '@/hooks/use-notifications';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/aid', label: 'Aid' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/alerts', label: 'Alerts' },
];

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const profileActions = [
  { href: '/preferences', label: 'Preferences', icon: Settings },
  { href: '/store-locator', label: 'Store Locator', icon: MapPin },
];

function ConsumerHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { data: myCart } = useMyCart();
  const cartId = myCart?.cartId ?? '';
  const { data: cartDetail } = useCart(cartId);
  const uniqueProductCount = useMemo(
    () => new Set((cartDetail?.items ?? []).map((item) => item.productId)).size,
    [cartDetail?.items],
  );
  const { data: unreadData } = useUnreadNotificationCount();
  const unreadCount = unreadData?.unreadCount ?? 0;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim().length >= 2) {
      router.push(`/browse?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-emerald-200/20 bg-[linear-gradient(135deg,#0d6668_0%,#0b5a5d_53%,#094f53_100%)] shadow-[0_10px_24px_rgba(5,33,35,0.22)]">
      <div className="mx-auto flex h-[64px] w-full max-w-[1280px] items-center gap-6 px-5 sm:px-8">
        <div className="flex shrink-0 items-center gap-5">
          <Link href="/home" className="flex shrink-0 items-center gap-2">
            <TrendingDown className="size-[18px] text-lime-300" />
            <span className="font-sans text-sm font-semibold tracking-tight text-emerald-50">
              ValueTrack
            </span>
          </Link>

          <nav className="hidden items-center gap-[18px] lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href + link.label}
                href={link.href}
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-3 py-1.5 text-[13px] font-semibold tracking-tight transition-all',
                  isActivePath(pathname, link.href)
                    ? 'bg-white/16 text-white ring-1 ring-white/35'
                    : 'text-emerald-100/85 hover:bg-white/10 hover:text-white',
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
              className="h-9 w-full rounded-full border border-white/85 bg-white px-4 pr-10 text-[13px] text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-lime-400 focus:ring-2 focus:ring-lime-300/30"
            />
            <Search className="absolute right-3 top-1/2 size-[15px] -translate-y-1/2 text-slate-400" />
          </div>
        </form>

        <div className="hidden items-center gap-1 lg:flex">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-emerald-100/90 hover:bg-white/12 hover:text-white"
          >
            <Link href="/carts" className="relative inline-flex">
              <ShoppingCart className="size-[15px]" />
              {uniqueProductCount > 0 && (
                <span className="absolute -right-2 -top-0 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-lime-300 px-1 text-[10px] font-bold leading-none text-emerald-950">
                  {uniqueProductCount > 99 ? '99+' : uniqueProductCount}
                </span>
              )}
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-9 w-9 rounded-full text-emerald-100/90 hover:bg-white/12 hover:text-white"
          >
            <Link href="/notifications" className="relative inline-flex">
              <Bell className="size-[15px]" />
              {unreadCount > 0 && (
                <span className="absolute -right-2 -top-0 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-lime-300 px-1 text-[10px] font-bold leading-none text-emerald-950">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              id="profile-menu-trigger"
              aria-label="Open profile menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-emerald-100/90 transition-colors hover:bg-white/12 hover:text-white"
            >
              <UserRound className="size-[15px]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium leading-none">
                    {user?.email ?? 'Signed in user'}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              {profileActions.map((action) => {
                const ActionIcon = action.icon;
                return (
                  <DropdownMenuItem key={action.href} onClick={() => router.push(action.href)}>
                    <ActionIcon className="mr-2 size-4" />
                    {action.label}
                  </DropdownMenuItem>
                );
              })}

              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} variant="destructive">
                <LogOut className="mr-2 size-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="ml-auto h-9 w-9 rounded-full text-emerald-50 hover:bg-white/12 hover:text-white lg:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-emerald-200/20 bg-emerald-950/45 px-4 pb-4 pt-3 backdrop-blur-sm lg:hidden">
          <form onSubmit={handleSearch} className="mb-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search Product"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-full border border-white/85 bg-white px-4 pr-10 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-lime-400 focus:ring-2 focus:ring-lime-300/30"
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
                  'flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                  isActivePath(pathname, link.href)
                    ? 'bg-white/16 text-white'
                    : 'text-emerald-100/85 hover:bg-white/10 hover:text-white',
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/carts"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-emerald-100/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              Cart{uniqueProductCount > 0 ? ` (${uniqueProductCount})` : ''}
            </Link>
            <Link
              href="/notifications"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-emerald-100/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </Link>
            <Link
              href="/preferences"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-emerald-100/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              Preferences
            </Link>
            <Link
              href="/store-locator"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-emerald-100/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              Store Locator
            </Link>
            <Link
              href="/forgot-password"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-emerald-100/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              Forgot Password
            </Link>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-red-200 transition-colors hover:bg-red-500/20 hover:text-red-100"
            >
              Sign Out
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}

function ConsumerFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-emerald-200/30 bg-[linear-gradient(135deg,#0d6668_0%,#0b5a5d_53%,#094f53_100%)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(163,230,53,0.15),transparent_48%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/35" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <Link href="/home" className="flex items-center gap-2">
              <TrendingDown className="size-5 text-lime-300" />
              <span className="font-display text-base font-semibold text-emerald-50">
                ValueTrack
              </span>
            </Link>
            <p className="mt-2 text-sm text-emerald-100/85">
              Compare grocery prices across Malaysian supermarkets. Save more on every shop.
            </p>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-emerald-50">Explore</h4>
            <ul className="space-y-1.5 text-sm text-emerald-100/80">
              <li>
                <Link href="/browse" className="transition-colors hover:text-lime-200">
                  Browse Products
                </Link>
              </li>
              <li>
                <Link href="/categories" className="transition-colors hover:text-lime-200">
                  Categories
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-emerald-50">Account</h4>
            <ul className="space-y-1.5 text-sm text-emerald-100/80">
              <li>
                <Link href="/carts" className="transition-colors hover:text-lime-200">
                  My Cart
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-lime-200">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-emerald-50">Data Sources</h4>
            <ul className="space-y-1.5 text-sm text-emerald-100/80">
              <li className="transition-colors hover:text-lime-200">OpenDOSM</li>
              <li className="transition-colors hover:text-lime-200">KPDN Malaysia</li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-emerald-200/25 pt-4 text-center text-xs text-emerald-100/75">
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
