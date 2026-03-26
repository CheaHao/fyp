'use client';

import Link from 'next/link';
import {
  Search,
  ShoppingCart,
  Wallet,
  Bell,
  Heart,
  MapPin,
  TrendingDown,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';
import { useAuth } from '@/components/providers/auth-provider';

const quickLinks = [
  {
    href: '/search',
    label: 'Search Products',
    icon: Search,
    description: 'Find and compare prices',
  },
  {
    href: '/carts',
    label: 'Shopping Carts',
    icon: ShoppingCart,
    description: 'Plan your shopping',
  },
  { href: '/spending', label: 'Spending', icon: Wallet, description: 'Track your expenses' },
  {
    href: '/alerts',
    label: 'Price Alerts',
    icon: Bell,
    description: 'Get notified on price drops',
  },
  { href: '/aid', label: 'Aid Programs', icon: Heart, description: 'Government aid eligibility' },
  { href: '/stores', label: 'Store Locator', icon: MapPin, description: 'Find nearby stores' },
];

export default function ConsumerDashboard() {
  const { user } = useAuth();
  const { data: categoriesData, isLoading: categoriesLoading } = useCategories({ limit: 50 });

  const categories = categoriesData?.data ?? [];

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          Welcome back{user?.email ? `, ${user.email.split('@')[0]}` : ''}
        </h1>
        <p className="text-muted-foreground text-sm md:text-base mt-1">
          Track prices, compare deals, and save on your daily essentials
        </p>
      </div>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickLinks.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer h-full rounded-2xl shadow-sm">
              <CardContent className="flex items-start gap-4 pt-6">
                <div className="flex items-center justify-center size-11 rounded-xl bg-primary/10 shrink-0">
                  <link.icon className="size-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-sm">{link.label}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{link.description}</p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Categories */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg md:text-xl font-semibold tracking-tight">Browse Categories</h2>
          <Link
            href="/search"
            className="text-sm text-primary hover:underline underline-offset-4 flex items-center gap-1"
          >
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {categoriesLoading ? (
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-24 rounded-full" />
            ))}
          </div>
        ) : (
          <div className="flex gap-2 flex-wrap">
            {categories.map((cat) => (
              <Link key={cat.categoryId} href={`/search?categoryId=${cat.categoryId}`}>
                <Badge
                  variant="outline"
                  className="cursor-pointer hover:bg-primary/10 hover:border-primary/40 transition-colors px-3 py-1.5 text-sm"
                >
                  {cat.categoryName}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Price Insights Teaser */}
      <Card className="rounded-2xl shadow-sm border-primary/20 bg-linear-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <TrendingDown className="size-4 text-green-600" />
            Start Saving Today
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Set up price alerts to get notified when your favourite products drop in price. Use the
            shopping cart comparison to find the cheapest store for your weekly shop.
          </p>
          <div className="flex gap-3 mt-4">
            <Link
              href="/alerts"
              className="text-sm font-medium text-primary hover:underline underline-offset-4"
            >
              Set up alerts
            </Link>
            <Link
              href="/carts"
              className="text-sm font-medium text-primary hover:underline underline-offset-4"
            >
              Create a cart
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
