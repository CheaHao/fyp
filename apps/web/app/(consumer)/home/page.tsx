'use client';

import Link from 'next/link';
import { ArrowRight, TrendingDown, Search, BarChart3, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';
import { useFeaturedProducts } from '@/hooks/use-search';
import { formatPrice } from '@/lib/utils';

function HeroSection() {
  return (
    <section className="overflow-hidden bg-[#F1F8F4]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-10 py-10 lg:flex-row lg:items-center lg:gap-14 lg:py-14">
          {/* ── Left: headline + CTA ── */}
          <div className="flex flex-col justify-center lg:w-[44%] lg:shrink-0">
            <span className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary">
              Malaysia's Price Tracker
            </span>
            <h1 className="font-display text-[2.1rem] font-bold leading-[1.15] tracking-tight text-slate-900 sm:text-[2.6rem]">
              Compare Grocery
              <br className="hidden sm:block" />
              Prices. Shop
              <br className="hidden sm:block" />
              Smarter.
            </h1>
            <p className="mt-4 max-w-85 text-[14.5px] leading-relaxed text-slate-500">
              Track prices from Mydin, Lotus's, Village Grocer and more. Find the best deals before
              every shopping trip.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild className="h-10 rounded-full px-6 text-sm font-semibold shadow-sm">
                <Link href="/browse">
                  Start Browsing
                  <ArrowRight className="ml-1.5 size-3.5" />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-10 rounded-full border-slate-300 px-6 text-sm font-medium text-slate-700 hover:border-slate-400 hover:bg-white"
              >
                <Link href="/deals">View Best Deals</Link>
              </Button>
            </div>
          </div>

          {/* ── Right: price comparison visual ── */}
          <div className="flex flex-1 items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-105">
              {/* Main card */}
              <div className="rounded-2xl bg-white p-5 shadow-[0_4px_28px_rgba(0,0,0,0.08)]">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Price comparison · Jasmine Rice 1kg
                  </p>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                    Live
                  </span>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      name: 'Mydin',
                      price: 'RM 2.49',
                      pct: 71,
                      colorBar: 'bg-primary',
                      best: true,
                    },
                    {
                      name: "Lotus's",
                      price: 'RM 2.90',
                      pct: 83,
                      colorBar: 'bg-amber-400',
                      best: false,
                    },
                    {
                      name: 'Village Grocer',
                      price: 'RM 3.20',
                      pct: 92,
                      colorBar: 'bg-rose-300',
                      best: false,
                    },
                    {
                      name: 'Jaya Grocer',
                      price: 'RM 3.50',
                      pct: 100,
                      colorBar: 'bg-slate-200',
                      best: false,
                    },
                  ].map((item) => (
                    <div key={item.name} className="flex items-center gap-3">
                      <span className="w-22 shrink-0 text-[12px] font-medium text-slate-600">
                        {item.name}
                      </span>
                      <div className="flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-2 rounded-full transition-all ${item.colorBar}`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                      <span className="w-13 shrink-0 text-right text-[12px] font-semibold text-slate-800">
                        {item.price}
                      </span>
                      {item.best ? (
                        <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                          Best
                        </span>
                      ) : (
                        <span className="w-7.5" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-primary/5 px-3 py-2.5">
                  <TrendingDown className="size-3.5 shrink-0 text-primary" />
                  <p className="text-[12px] text-slate-600">
                    <span className="font-semibold text-primary">Save RM 1.01</span> by shopping at
                    Mydin vs average
                  </p>
                </div>
              </div>

              {/* Floating chip — top right */}
              <div className="absolute -right-2 -top-4 rounded-xl bg-white px-3 py-2 shadow-lg">
                <p className="text-[10px] font-medium text-slate-400">Products tracked</p>
                <p className="text-[15px] font-bold text-slate-900">5,000+</p>
              </div>

              {/* Floating chip — bottom left */}
              <div className="absolute -bottom-4 -left-2 rounded-xl bg-white px-3 py-2 shadow-lg">
                <p className="text-[10px] font-medium text-slate-400">Supermarkets</p>
                <p className="text-[15px] font-bold text-slate-900">8 stores</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ValueProps() {
  const items = [
    {
      icon: Search,
      title: 'Search & Compare',
      description: 'Browse thousands of products and compare prices across supermarkets instantly.',
    },
    {
      icon: TrendingDown,
      title: 'Price Predictions',
      description: 'ML-powered forecasts help you time your purchases for the best prices.',
    },
    {
      icon: BarChart3,
      title: 'Spending Insights',
      description: 'Track your grocery spending with category breakdowns and monthly trends.',
    },
    {
      icon: ShieldCheck,
      title: 'SARA Eligible',
      description: 'Easily identify products eligible under government aid programs.',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.title} className="flex flex-col gap-2">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <item.icon className="size-5" />
            </div>
            <h3 className="text-sm font-semibold">{item.title}</h3>
            <p className="text-sm text-muted-foreground">{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Cycles through neutral tones for cards based on position */
const CARD_TONES = [
  'bg-slate-100',
  'bg-zinc-200',
  'bg-gray-100',
  'bg-stone-200',
  'bg-neutral-100',
  'bg-slate-200',
] as const;

function CategoriesSection() {
  const { data, isLoading } = useCategories({ page: 1, limit: 50 });

  // Only show top-level categories (parentName is null)
  const topCategories = data?.data?.filter((c) => !c.parentName).slice(0, 6) ?? [];

  return (
    <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Heading */}
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Shop Our Top Categories
        </h2>
        <Link
          href="/categories"
          className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
        >
          View all →
        </Link>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-3/4 rounded-2xl" />
            ))
          : topCategories.map((cat, i) => {
              const tone = CARD_TONES[i % CARD_TONES.length];
              return (
                <Link
                  key={cat.categoryId}
                  href={`/browse?categoryId=${cat.categoryId}`}
                  className={`group relative flex aspect-3/4 flex-col overflow-hidden rounded-2xl border border-slate-200 ${tone} shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md`}
                >
                  {/* Initial letter watermark */}
                  <span className="absolute -bottom-3 -right-2 select-none text-[80px] font-black leading-none text-black/6">
                    {cat.categoryName.charAt(0)}
                  </span>
                  {/* Category label */}
                  <div className="relative mt-auto p-4">
                    <span className="block text-[14px] font-semibold leading-tight text-slate-800">
                      {cat.categoryName}
                    </span>
                  </div>
                </Link>
              );
            })}
      </div>
    </section>
  );
}

function FeaturedProducts() {
  const { data, isLoading } = useFeaturedProducts(6);

  const products = data?.data ?? [];

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      {/* Section heading */}
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Featured Products
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Best prices across Malaysia's top supermarkets, updated daily.
          </p>
        </div>
        <Link
          href="/browse?sort=price_asc"
          className="hidden shrink-0 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800 sm:block"
        >
          View all →
        </Link>
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Skeleton className="mb-4 aspect-4/3 rounded-xl" />
                <Skeleton className="mb-3 h-4 w-1/3 rounded-full" />
                <Skeleton className="mb-1.5 h-5 w-4/5 rounded" />
                <Skeleton className="mb-4 h-4 w-1/2 rounded" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            ))
          : products.map((product) => {
              const unitInfo = [product.unitSize, product.unitLabel].filter(Boolean).join(' ');
              const meta = [product.brand, unitInfo || null].filter(Boolean).join(' · ');
              return (
                <div
                  key={product.productId}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg"
                >
                  {/* ── Image area ── */}
                  <div className="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-t-2xl bg-slate-50">
                    {product.isAidEligible && (
                      <span className="absolute left-3 top-3 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        SARA
                      </span>
                    )}
                    {/* Large initial watermark as product visual placeholder */}
                    <span className="select-none text-[80px] font-black leading-none text-slate-200 transition-transform duration-300 group-hover:scale-110">
                      {product.name.charAt(0).toUpperCase()}
                    </span>
                  </div>

                  {/* ── Card body ── */}
                  <div className="flex flex-1 flex-col gap-2.5 p-4 pt-3.5">
                    {/* Category pill */}
                    {product.categoryName && (
                      <span className="w-fit rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                        {product.categoryName}
                      </span>
                    )}

                    {/* Product name */}
                    <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-slate-800">
                      {product.name}
                    </p>

                    {/* Brand + unit metadata */}
                    {meta ? (
                      <p className="text-xs text-slate-400">{meta}</p>
                    ) : (
                      <p className="text-xs text-transparent select-none">—</p>
                    )}

                    {/* Price + store row */}
                    <div className="mt-auto flex items-baseline justify-between pt-1">
                      {product.lowestPrice != null ? (
                        <span className="text-[17px] font-bold text-primary">
                          {formatPrice(product.lowestPrice)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Price unavailable</span>
                      )}
                      {product.supermarketName && (
                        <span className="truncate pl-2 text-[11px] text-slate-400">
                          at {product.supermarketName}
                        </span>
                      )}
                    </div>

                    {/* CTA */}
                    <Link
                      href={`/products/${product.productId}`}
                      className="mt-1 flex h-9 w-full items-center justify-center rounded-lg border border-slate-300 text-[13px] font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 active:bg-slate-100"
                    >
                      View Product
                    </Link>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Mobile "view all" */}
      <div className="mt-7 text-center sm:hidden">
        <Link
          href="/browse?sort=price_asc"
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          View all products →
        </Link>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoriesSection />
      <ValueProps />
      <FeaturedProducts />
    </>
  );
}
