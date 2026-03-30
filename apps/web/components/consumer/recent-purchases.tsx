'use client';

import Link from 'next/link';
import { ArrowRight, ShoppingBag } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPrice } from '@/lib/utils';
import { useSpending } from '@/hooks/use-spending';
import { useFeaturedProducts } from '@/hooks/use-search';

const PRODUCT_EMOJIS: Record<string, string> = {
  rice: 'RS',
  milk: 'ML',
  oil: 'OL',
  bread: 'BR',
  egg: 'EG',
  eggs: 'EG',
  chicken: 'CK',
  beef: 'BF',
  fish: 'FS',
  seafood: 'SF',
  pork: 'PK',
  vegetable: 'VG',
  vegetables: 'VG',
  fruit: 'FR',
  fruits: 'FR',
  noodle: 'ND',
  noodles: 'ND',
  pasta: 'PS',
  cereal: 'CR',
  coffee: 'CF',
  tea: 'TE',
  drink: 'DK',
  drinks: 'DK',
  juice: 'JC',
  water: 'WT',
  snack: 'SN',
  snacks: 'SN',
  biscuit: 'BS',
  biscuits: 'BS',
  chocolate: 'CH',
  sauce: 'SC',
  condiment: 'CD',
  spice: 'SP',
  spices: 'SP',
  dairy: 'DY',
  cheese: 'CZ',
  butter: 'BT',
  yogurt: 'YG',
  flour: 'FL',
  sugar: 'SG',
  salt: 'SL',
};

function getProductMonogram(name: string): string {
  const lower = name.toLowerCase();
  for (const [keyword, value] of Object.entries(PRODUCT_EMOJIS)) {
    if (lower.includes(keyword)) return value;
  }

  const words = name
    .split(/[\s&/-]+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length === 0) return 'PR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

interface RecentCard {
  id: string;
  name: string;
  price: number | null;
  category: string | null;
  productId?: string;
}

export function RecentPurchases() {
  const { data: spendingData, isLoading: spendingLoading } = useSpending({ limit: 10 });
  const { data: featuredData, isLoading: featuredLoading } = useFeaturedProducts(8);

  const spending = spendingData?.data ?? [];

  let cards: RecentCard[] = [];

  if (spending.length > 0) {
    const seen = new Set<string>();
    for (const tx of spending) {
      for (const item of tx.items ?? []) {
        if (item.productName && !seen.has(item.productName)) {
          seen.add(item.productName);
          cards.push({
            id: item.spendingItemId,
            name: item.productName,
            price: Number(item.unitPrice) || null,
            category: null,
            productId: item.productId ?? undefined,
          });
        }
      }
    }
  }

  if (cards.length === 0 && !spendingLoading) {
    const featured = featuredData?.data ?? [];
    cards = featured.map((product) => ({
      id: product.productId,
      name: product.name,
      price: product.lowestPrice !== null ? Number(product.lowestPrice) : null,
      category: product.categoryName ?? null,
      productId: product.productId,
    }));
  }

  const isLoading = spendingLoading || (cards.length === 0 && featuredLoading);

  if (isLoading) {
    return (
      <section className="space-y-4">
        <div className="space-y-1">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-7 w-64 rounded-full" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (cards.length === 0) return null;

  const label = spending.length > 0 ? 'Recently bought' : 'Featured products';

  return (
    <section className="space-y-4 rounded-[2rem] border border-border bg-[linear-gradient(180deg,#ffffff_0%,#f8faf9_100%)] p-5 shadow-[0_20px_60px_-42px_rgba(15,23,42,0.24)] sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{label}</p>
          <h2 className="text-xl font-semibold tracking-tight">Jump back into your last basket</h2>
          <p className="text-sm text-muted-foreground">
            {cards.length} product{cards.length === 1 ? '' : 's'} ready to reopen
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/search">
            <ShoppingBag className="size-4" />
            Browse all
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {cards.map((card) => {
          const content = (
            <div className="flex items-center gap-4 rounded-2xl border border-border bg-background px-4 py-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:bg-card hover:shadow-md">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-semibold tracking-wide text-primary">
                {getProductMonogram(card.name)}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="line-clamp-2 text-base font-medium leading-6">{card.name}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {card.category ? (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {card.category}
                    </span>
                  ) : null}
                  {card.price !== null ? (
                    <span className="text-sm font-semibold text-primary">
                      {formatPrice(card.price)}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <ArrowRight className="size-4" />
              </div>
            </div>
          );

          return card.productId ? (
            <Link key={card.id} href={`/products/${card.productId}`}>
              {content}
            </Link>
          ) : (
            <div key={card.id}>{content}</div>
          );
        })}
      </div>
    </section>
  );
}
