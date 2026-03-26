'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ShoppingCart, Wallet, Bell, Heart, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserMenu } from '@/components/consumer/user-menu';
import { MobileNav } from '@/components/consumer/mobile-nav';

const navItems = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/carts', label: 'Carts', icon: ShoppingCart },
  { href: '/spending', label: 'Spending', icon: Wallet },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/aid', label: 'Aid', icon: Heart },
  { href: '/stores', label: 'Stores', icon: MapPin },
];

export { navItems };

export function ConsumerNavbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur-md supports-backdrop-filter:bg-background/60 shadow-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="mr-8 flex items-center gap-2">
          <div className="flex items-center justify-center size-8 rounded-lg bg-primary text-primary-foreground">
            <span className="text-sm font-bold">VT</span>
          </div>
          <span className="text-lg font-bold tracking-tight">ValueTrack</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-primary/10 text-primary shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <UserMenu />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
