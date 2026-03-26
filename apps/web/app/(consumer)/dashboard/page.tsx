'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Compass,
  HeartHandshake,
  Layers3,
  MapPinned,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  WalletCards,
} from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { RecommendationCard } from '@/components/consumer/recommendation-card';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAlertRules } from '@/hooks/use-alerts';
import { useAidPrograms } from '@/hooks/use-aid';
import { useCarts } from '@/hooks/use-carts';
import { useCategories } from '@/hooks/use-categories';
import { useStores } from '@/hooks/use-retailers';
import { useRecommendations } from '@/hooks/use-spending';
import { formatNumber } from '@/lib/utils';

const quickLinks = [
  {
    href: '/search',
    label: 'Explore prices',
    icon: Search,
    description: 'Compare products and see where the cheapest shelf is today.',
  },
  {
    href: '/carts',
    label: 'Build a shopping plan',
    icon: ShoppingBag,
    description: 'Turn your next grocery run into a trackable, comparable basket.',
  },
  {
    href: '/spending',
    label: 'Review spending',
    icon: WalletCards,
    description: 'Spot habits, totals, and recurring spend across recent trips.',
  },
  {
    href: '/alerts',
    label: 'Create alerts',
    icon: Bell,
    description: 'Get notified the moment staple items move into your target range.',
  },
  {
    href: '/aid',
    label: 'Browse aid support',
    icon: HeartHandshake,
    description: 'Discover programs and smarter ways to stretch eligible budgets.',
  },
  {
    href: '/stores',
    label: 'Open the store map',
    icon: MapPinned,
    description: 'Switch between chains, maps, and nearby branches from one view.',
  },
] as const;

export default function ConsumerDashboard() {
  const { user } = useAuth();
  const { data: categoriesData, isLoading: categoriesLoading } = useCategories({ limit: 50 });
  const { data: cartsData } = useCarts({ limit: 1 });
  const { data: alertsData } = useAlertRules({ limit: 20 });
  const { data: aidProgramsData } = useAidPrograms({ limit: 1 });
  const { data: storesData } = useStores({ limit: 1 });
  const { data: recommendationsData } = useRecommendations();

  const categories = categoriesData?.data ?? [];
  const recommendations = recommendationsData?.data ?? [];
  const activeAlerts = alertsData?.data.filter((rule) => rule.isActive).length ?? 0;
  const greetingName = user?.email ? user.email.split('@')[0] : 'there';

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Daily savings board"
        title={`Welcome back, ${greetingName}`}
        description="Move from price discovery to action faster. Search essentials, compare baskets, and keep an eye on the products that matter to your household."
        actions={
          <>
            <Button size="lg" asChild>
              <Link href="/search">
                <Search className="size-4" />
                Start comparing
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/carts">
                <ShoppingBag className="size-4" />
                Open plans
              </Link>
            </Button>
          </>
        }
        stats={[
          {
            label: 'Saved plans',
            value: formatNumber(cartsData?.total ?? 0),
            hint: 'Shopping baskets ready to compare across stores.',
            icon: ShoppingBag,
            tone: 'primary',
          },
          {
            label: 'Active alerts',
            value: formatNumber(activeAlerts),
            hint: `${formatNumber(alertsData?.total ?? 0)} total products being watched.`,
            icon: Bell,
            tone: 'mint',
          },
          {
            label: 'Aid programs',
            value: formatNumber(aidProgramsData?.total ?? 0),
            hint: 'Support options and budget-friendly eligible products.',
            icon: HeartHandshake,
            tone: 'amber',
          },
          {
            label: 'Store network',
            value: formatNumber(storesData?.total ?? 0),
            hint: 'Branches available across the consumer map.',
            icon: Compass,
            tone: 'sky',
          },
        ]}
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="rounded-[1.5rem] border border-white/70 bg-white/70 p-4 dark:border-white/10 dark:bg-white/6">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Ready to start
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Search for a staple product first, then turn the cheapest option into an alert or add
              it straight into a cart for comparison.
            </p>
          </div>
          <div className="rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(249,115,22,0.15),rgba(14,165,233,0.14))] p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-primary" />
              Smart next step
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Use price alerts after you compare. That way you only monitor products worth waiting
              for.
            </p>
          </div>
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title="Explore the workspace"
        description="Every route has been reshaped to make the shopper journey feel more guided and visual."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="group rounded-[1.6rem] border border-transparent bg-[linear-gradient(180deg,rgba(255,255,255,0.78),rgba(255,255,255,0.52))] p-5 shadow-sm ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:border-primary/15 hover:shadow-lg dark:bg-white/6 dark:ring-white/10"
            >
              <div className="flex items-start gap-4">
                <div className="flex size-12 items-center justify-center rounded-[1.2rem] bg-primary/10 text-primary shadow-inner shadow-primary/10">
                  <link.icon className="size-5" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold">{link.label}</h3>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{link.description}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </ConsumerSection>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <ConsumerSection
          title="Browse by category"
          description="Jump straight into a focused product search."
          action={
            <Button variant="outline" size="sm" asChild>
              <Link href="/search">See all categories</Link>
            </Button>
          }
        >
          {categoriesLoading ? (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 10 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-28 rounded-full" />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {categories.map((category) => (
                <Link key={category.categoryId} href={`/search?categoryId=${category.categoryId}`}>
                  <Badge
                    variant="outline"
                    className="rounded-full border-white/70 bg-white/80 px-4 py-2 text-sm font-medium transition-all hover:border-primary/30 hover:bg-primary/8"
                  >
                    {category.categoryName}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </ConsumerSection>

        <ConsumerSection
          title="Savings coach"
          description="Quick nudges based on the data already in your workspace."
        >
          {recommendations.length > 0 ? (
            <div className="space-y-3">
              {recommendations.slice(0, 3).map((recommendation) => (
                <RecommendationCard
                  key={`${recommendation.type}-${recommendation.title}`}
                  recommendation={recommendation}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-primary/20 bg-primary/6 p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <TrendingDown className="size-4 text-emerald-600" />
                Start saving today
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Create a shopping plan or log a few transactions and ValueTrack will begin surfacing
                smarter spending suggestions.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" asChild>
                  <Link href="/carts">Create a cart</Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/spending">Log spending</Link>
                </Button>
              </div>
            </div>
          )}
        </ConsumerSection>
      </div>

      <ConsumerSection
        title="Collection size"
        description="A broader catalogue means more useful comparisons and category routes."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-[1.5rem] bg-muted/40 p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Layers3 className="size-4 text-primary" />
              Categories loaded
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">
              {formatNumber(categoriesData?.total ?? categories.length)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Organized routes for daily essentials and household staples.
            </p>
          </div>
          <div className="rounded-[1.5rem] bg-muted/40 p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Bell className="size-4 text-primary" />
              Watchlist ready
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">
              {formatNumber(alertsData?.total ?? 0)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Active and paused alerts live alongside the products you compare.
            </p>
          </div>
          <div className="rounded-[1.5rem] bg-muted/40 p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Search className="size-4 text-primary" />
              Guided discovery
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">1 workspace</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Search, plan, alert, and map views now follow one consistent visual rhythm.
            </p>
          </div>
        </div>
      </ConsumerSection>
    </div>
  );
}
