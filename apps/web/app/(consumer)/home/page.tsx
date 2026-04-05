'use client';

import Link from 'next/link';
import { ArrowRight, Apple, Leaf, Fish } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';
import { useFeaturedProducts } from '@/hooks/use-search';
import { formatPrice } from '@/lib/utils';

const HERO_COMPARE_ITEMS = [
  {
    store: 'Mydin',
    price: 'RM 5.90',
    width: 62,
    toneClassName: 'bg-emerald-500',
    best: true,
  },
  {
    store: "Lotus's",
    price: 'RM 6.40',
    width: 72,
    toneClassName: 'bg-teal-400',
    best: false,
  },
  {
    store: 'Jaya Grocer',
    price: 'RM 7.10',
    width: 86,
    toneClassName: 'bg-cyan-300',
    best: false,
  },
  {
    store: 'Village Grocer',
    price: 'RM 7.80',
    width: 100,
    toneClassName: 'bg-slate-300',
    best: false,
  },
];

function HeroSection() {
  return (
    <section className="overflow-hidden px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-5 lg:px-8 lg:pb-8">
      <div className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[30px] bg-[linear-gradient(135deg,#0d6668_0%,#0b5a5d_53%,#094f53_100%)] shadow-[0_22px_60px_rgba(5,33,35,0.22)]">
          <Leaf
            className="pointer-events-none absolute left-7 top-6 size-8 text-white/15"
            strokeWidth={1.5}
          />
          <Apple
            className="pointer-events-none absolute bottom-7 left-12 size-8 text-white/12"
            strokeWidth={1.5}
          />
          <Fish
            className="pointer-events-none absolute bottom-9 right-12 size-8 text-white/12"
            strokeWidth={1.5}
          />

          <div className="relative z-10 grid min-h-[510px] grid-cols-1 lg:min-h-[420px] lg:grid-cols-2">
            <div className="flex flex-col justify-center px-7 pb-4 pt-12 sm:px-12 lg:px-16 lg:py-14">
              <p className="mb-4 text-[12px] font-bold uppercase tracking-[0.16em] text-emerald-100/90">
                Everyday Grocery Savings
              </p>
              <h1 className="font-display text-[2.35rem] font-extrabold leading-[1.04] tracking-tight text-slate-50 sm:text-[2.9rem] lg:text-[3.25rem]">
                We bring better grocery prices to your door
              </h1>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-emerald-50/85 sm:text-[16px]">
                Compare real prices from Mydin, Lotus&apos;s, Jaya Grocer and more to build the
                smartest cart before your next trip.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Button
                  asChild
                  className="h-12 rounded-xl bg-emerald-700 px-8 text-sm font-extrabold text-white shadow-[0_14px_28px_rgba(4,20,20,0.28)] ring-2 ring-white hover:bg-emerald-800"
                >
                  <Link href="/browse">
                    Check Price Now
                    <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="relative flex items-center justify-center px-6 pb-12 pt-3 sm:px-10 lg:px-8 lg:py-10">
              <div className="relative w-full max-w-[360px]">
                <div className="hero-float relative mx-auto w-[285px] sm:w-[330px]">
                  <div className="absolute inset-x-8 top-[11.5rem] h-10 rounded-full bg-black/30 blur-2xl" />
                  <div className="hero-pulse absolute -left-16 bottom-[2.50rem] z-20 rounded-full bg-lime-200 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900 shadow-lg">
                    Live compare
                  </div>
                  <div className="hero-pulse absolute -right-20 bottom-[2.25rem] z-20 rounded-full bg-emerald-950 px-3.5 py-1.5 text-[11px] font-bold text-emerald-100 shadow-lg">
                    Save up to RM 1.90
                  </div>

                  <div className="relative overflow-hidden rounded-[24px] border border-emerald-100/75 bg-gradient-to-b from-white via-emerald-50/85 to-emerald-100/95 p-5 shadow-[0_18px_36px_rgba(6,30,22,0.34)]">
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-teal-700">
                          Compare prices
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">Cooking Oil 1kg</p>
                      </div>
                      <span className="rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-50">
                        Updated now
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {HERO_COMPARE_ITEMS.map((item) => (
                        <div key={item.store} className="flex items-center gap-2.5">
                          <span className="w-[5.5rem] shrink-0 text-[12px] font-semibold text-slate-600">
                            {item.store}
                          </span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-emerald-100">
                            <div
                              className={`h-full rounded-full ${item.toneClassName}`}
                              style={{ width: `${item.width}%` }}
                            />
                          </div>
                          <span className="w-16 shrink-0 text-right text-[12px] font-bold text-slate-800">
                            {item.price}
                          </span>
                          {item.best ? (
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                              Best
                            </span>
                          ) : (
                            <span className="w-9" />
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 rounded-xl bg-emerald-900 px-3.5 py-2.5">
                      <p className="text-[12px] font-semibold text-emerald-50">
                        Cheapest today: <span className="font-extrabold">Mydin</span> saves RM 1.90
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-emerald-200 pt-3 text-[11px] font-semibold text-slate-600">
                      <span>8 supermarkets</span>
                      <span>5,000+ products</span>
                      <span>Daily updates</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute -bottom-[7.5rem] left-1/2 h-[12.5rem] w-[130%] -translate-x-1/2 rounded-[100%] bg-white/97" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/50" />
        </div>
      </div>
    </section>
  );
}
const CATEGORY_TAGLINE_MAP: Array<{ keywords: string[]; subtitle: string }> = [
  {
    keywords: ['fresh', 'produce', 'vegetable', 'veggie', 'fruit'],
    subtitle: 'Local market picks',
  },
  {
    keywords: ['snack', 'bakery', 'bread', 'biscuit', 'cookie'],
    subtitle: 'In-store favorites',
  },
  {
    keywords: ['beverage', 'drink', 'juice', 'water', 'coffee', 'tea'],
    subtitle: 'Chill and refresh',
  },
  {
    keywords: ['meat', 'beef', 'chicken', 'poultry', 'seafood', 'fish'],
    subtitle: 'Daily protein essentials',
  },
  { keywords: ['dairy', 'milk', 'cheese', 'egg'], subtitle: 'Fresh fridge staples' },
  {
    keywords: ['rice', 'grain', 'flour', 'noodle', 'pasta', 'cereal'],
    subtitle: 'Pantry essentials',
  },
  { keywords: ['frozen'], subtitle: 'Quick meal solutions' },
];

function getCategoryTagline(name: string): string {
  const lower = name.toLowerCase();
  for (const { keywords, subtitle } of CATEGORY_TAGLINE_MAP) {
    if (keywords.some((kw) => lower.includes(kw))) return subtitle;
  }
  return 'Smart grocery choices';
}

function CategoriesSection() {
  const { data, isLoading } = useCategories({ page: 1, limit: 50 });

  const topCategories = data?.data?.filter((c) => !c.parentName).slice(0, 5) ?? [];

  return (
    <section className="overflow-hidden px-4 pb-6 pt-2 sm:px-6 sm:pb-8 sm:pt-3 lg:px-8 lg:pb-10">
      <div className="mx-auto max-w-7xl">
        {isLoading ? (
          <div className="-mx-1 overflow-x-auto px-1 lg:mx-0 lg:overflow-visible lg:px-0">
            <div className="flex min-w-max gap-3 pb-1 lg:min-w-0 lg:grid lg:grid-cols-6 lg:pb-0">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="min-h-[104px] min-w-[200px] rounded-2xl border border-emerald-100 bg-white p-4 lg:min-w-0"
                >
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="mt-2 h-3 w-[5.5rem] rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="-mx-1 overflow-x-auto px-1 lg:mx-0 lg:overflow-visible lg:px-0">
            <div className="flex min-w-max gap-3 pb-1 lg:min-w-0 lg:grid lg:grid-cols-6 lg:pb-0">
              {topCategories.map((cat) => {
                const subtitle = getCategoryTagline(cat.categoryName);

                return (
                  <Link
                    key={cat.categoryId}
                    href={`/browse?categoryId=${cat.categoryId}`}
                    className="group min-h-[104px] min-w-[200px] overflow-hidden rounded-2xl border border-emerald-100 bg-white px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 lg:min-w-0"
                  >
                    <p className="text-[1.1rem] font-semibold leading-tight tracking-tight text-slate-900">
                      {cat.categoryName}
                    </p>
                    <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>
                  </Link>
                );
              })}

              <Link
                href="/categories"
                className="group flex min-h-[104px] min-w-[108px] flex-col items-center justify-center rounded-2xl border border-emerald-600 bg-emerald-700 text-center text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 lg:min-w-0"
              >
                <span className="mb-2 inline-flex size-10 items-center justify-center rounded-full bg-white/15 text-white">
                  <ArrowRight className="size-4" />
                </span>
                <span className="text-[1.02rem] font-semibold text-white">See all</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
function FeaturedProducts() {
  const { data, isLoading } = useFeaturedProducts(10);

  const products = data ?? [];

  // Don't render section if there's no data and we're done loading
  if (!isLoading && products.length === 0) return null;

  return (
    <section className="overflow-hidden px-4 pb-10 pt-2 sm:px-6 sm:pb-14 sm:pt-3 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 sm:mb-7">
          <h2 className="font-display text-[1.85rem] font-bold leading-tight tracking-tight text-emerald-950 sm:text-[2.1rem]">
            Popular Items
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {isLoading
            ? Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-[14px] border border-slate-200/90 bg-white p-3.5"
                >
                  <Skeleton className="h-28 w-full rounded-lg" />
                  <div className="mt-3 space-y-2">
                    <Skeleton className="h-4 w-4/5 rounded" />
                    <Skeleton className="h-3 w-2/3 rounded" />
                    <Skeleton className="h-6 w-2/3 rounded" />
                    <Skeleton className="h-9 w-full rounded-xl" />
                  </div>
                </div>
              ))
            : products.map((product) => {
                const subtitle = product.cheapestRetailer ?? product.categoryName ?? 'Local shop';
                const displayPrice =
                  product.cheapestPrice != null
                    ? formatPrice(product.cheapestPrice).replace('RM ', 'RM')
                    : null;

                return (
                  <Link
                    key={product.productId}
                    href={`/products/${product.productId}`}
                    className="group flex h-full min-h-[352px] flex-col overflow-hidden rounded-[14px] border border-slate-200/90 bg-white p-3.5 shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_10px_22px_rgba(5,33,35,0.12)]"
                  >
                    <div className="relative flex h-30 items-center justify-center">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-full max-h-[120px] w-full max-w-[130px] object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                            const fallback = e.currentTarget
                              .nextElementSibling as HTMLElement | null;
                            if (fallback) fallback.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <span
                        className="hidden select-none text-[52px] font-bold leading-none text-emerald-900/35"
                        style={{ display: product.imageUrl ? 'none' : 'flex' }}
                      >
                        {product.name.charAt(0).toUpperCase()}
                      </span>
                    </div>

                    <div className="mt-6 flex flex-1 flex-col">
                      <p className="line-clamp-2 text-center text-[15px] font-bold leading-snug text-slate-950">
                        {product.name}
                      </p>
                      <p className="mt-2 line-clamp-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        ({subtitle})
                      </p>

                      <div className="mt-auto pt-4">
                        <div className="text-center text-emerald-700">
                          {displayPrice ? (
                            <span className="text-[1.8rem] font-extrabold leading-none">
                              {displayPrice}
                            </span>
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">No price</span>
                          )}
                        </div>
                        <div className="mt-3 flex h-9 items-center justify-center rounded-xl bg-emerald-50 text-[13px] font-semibold text-emerald-800 transition-colors group-hover:bg-emerald-700 group-hover:text-white">
                          Check Price
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
    </section>
  );
}
export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoriesSection />
      <FeaturedProducts />
    </>
  );
}
