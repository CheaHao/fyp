'use client';

import Link from 'next/link';
import {
  ArrowRight,
  TrendingDown,
  Search,
  BarChart3,
  ShieldCheck,
  Apple,
  Beef,
  Milk,
  Coffee,
  Cookie,
  ShoppingBasket,
  Droplets,
  Baby,
  Snowflake,
  UtensilsCrossed,
  Sandwich,
  FlaskConical,
  Leaf,
  Fish,
  Egg,
  Package,
  LayoutGrid,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';
import { useFeaturedProducts } from '@/hooks/use-search';
import { formatPrice } from '@/lib/utils';

function HeroSection() {
  return (
    <section className="overflow-hidden bg-[#f5f5f5]">
      <div className="mx-auto max-w-350">
        <div className="grid min-h-105 grid-cols-1 lg:grid-cols-2 lg:min-h-120">
          {/* ── Left: headline + CTA ── */}
          <div className="flex flex-col justify-center px-8 py-12 sm:px-12 lg:py-16 lg:pl-16 lg:pr-10 xl:pl-20">
            <p className="mb-3 text-[13px] font-semibold italic text-slate-500">
              #Smart Grocery Shopping
            </p>
            <h1 className="font-display text-[2.2rem] font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-[2.8rem] lg:text-[3.2rem]">
              Compare Prices.
              <br />
              Shop Smarter!
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-slate-500">
              Track prices from Mydin, Lotus&apos;s, Village Grocer and more. Find the best deals
              before every shopping trip.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild className="h-11 rounded-full px-7 text-sm font-semibold shadow-sm">
                <Link href="/browse">
                  Start Browsing
                  <ArrowRight className="ml-1.5 size-3.5" />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-11 rounded-full border-slate-300 px-7 text-sm font-medium text-slate-700 hover:border-slate-400 hover:bg-white"
              >
                <Link href="/deals">View Best Deals</Link>
              </Button>
            </div>

          </div>

          {/* ── Right: price comparison visual ── */}
          <div className="flex items-center justify-center px-6 py-10 sm:px-10 lg:py-0">
            <div className="w-full max-w-lg">
              {/* Main card */}
              <div className="rounded-2xl border border-white/60 bg-white p-6 shadow-[0_4px_32px_rgba(0,0,0,0.08)] sm:p-8">
                <div className="mb-5 flex items-center justify-between">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">
                    Price comparison · Jasmine Rice 1kg
                  </p>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                    Live
                  </span>
                </div>

                <div className="space-y-3.5">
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
                    <div key={item.name} className="flex items-center gap-3.5">
                      <span className="w-26 shrink-0 text-[13px] font-medium text-slate-600">
                        {item.name}
                      </span>
                      <div className="flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-2.5 rounded-full transition-all ${item.colorBar}`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                      <span className="w-15 shrink-0 text-right text-[13px] font-semibold text-slate-800">
                        {item.price}
                      </span>
                      {item.best ? (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Best
                        </span>
                      ) : (
                        <span className="w-9" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3">
                  <TrendingDown className="size-4 shrink-0 text-primary" />
                  <p className="text-[13px] text-slate-600">
                    <span className="font-semibold text-primary">Save RM 1.01</span> by shopping at
                    Mydin vs average
                  </p>
                </div>

                {/* Inline stats row */}
                <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <div className="flex-1 text-center">
                    <p className="text-sm font-bold text-slate-900">5,000+</p>
                    <p className="text-[11px] text-slate-400">Products</p>
                  </div>
                  <div className="h-7 w-px bg-slate-100" />
                  <div className="flex-1 text-center">
                    <p className="text-sm font-bold text-slate-900">8 stores</p>
                    <p className="text-[11px] text-slate-400">Supermarkets</p>
                  </div>
                  <div className="h-7 w-px bg-slate-100" />
                  <div className="flex-1 text-center">
                    <p className="text-sm font-bold text-slate-900">Daily</p>
                    <p className="text-[11px] text-slate-400">Updates</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const CATEGORY_ICON_MAP: Array<{ keywords: string[]; icon: React.ElementType }> = [
  { keywords: ['fresh', 'produce', 'vegetable', 'veggie'], icon: Leaf },
  { keywords: ['fruit', 'apple'], icon: Apple },
  { keywords: ['meat', 'beef', 'pork', 'poultry', 'chicken'], icon: Beef },
  { keywords: ['seafood', 'fish', 'prawn', 'shrimp'], icon: Fish },
  { keywords: ['dairy', 'milk', 'cheese', 'yogurt', 'yoghurt', 'cream'], icon: Milk },
  { keywords: ['egg'], icon: Egg },
  { keywords: ['beverage', 'drink', 'juice', 'water', 'soda', 'coffee', 'tea'], icon: Coffee },
  {
    keywords: ['snack', 'crisp', 'chip', 'biscuit', 'confection', 'sweet', 'candy', 'chocolate'],
    icon: Cookie,
  },
  {
    keywords: ['rice', 'grain', 'flour', 'noodle', 'pasta', 'cereal', 'bread', 'bakery'],
    icon: ShoppingBasket,
  },
  { keywords: ['frozen'], icon: Snowflake },
  {
    keywords: ['condiment', 'sauce', 'seasoning', 'spice', 'oil', 'vinegar'],
    icon: UtensilsCrossed,
  },
  { keywords: ['sandwich', 'bread', 'toast'], icon: Sandwich },
  { keywords: ['household', 'cleaning', 'detergent', 'laundry', 'wash'], icon: Droplets },
  { keywords: ['personal', 'care', 'health', 'hygiene', 'beauty', 'skin'], icon: FlaskConical },
  { keywords: ['baby', 'infant', 'toddler', 'kid', 'child'], icon: Baby },
];

function getCategoryIcon(name: string): React.ElementType {
  const lower = name.toLowerCase();
  for (const { keywords, icon } of CATEGORY_ICON_MAP) {
    if (keywords.some((kw) => lower.includes(kw))) return icon;
  }
  return Package;
}

const CATEGORY_IMAGE_MAP: Array<{ keywords: string[]; src: string }> = [
  {
    keywords: ['alcohol', 'liquor', 'wine', 'beer', 'spirit', 'whisky', 'whiskey'],
    src: '/category/alcohol.png',
  },
  { keywords: ['baby', 'infant', 'toddler', 'kid', 'child'], src: '/category/babyandkids.png' },
  {
    keywords: [
      'bakery',
      'pastry',
      'patisserie',
      'cake',
      'dessert',
      'confection',
      'sweet',
      'candy',
      'chocolate',
      'biscuit',
      'snack',
      'crisp',
      'chip',
      'cookie',
    ],
    src: '/category/bakery.png',
  },
  {
    keywords: ['beverage', 'drink', 'juice', 'water', 'soda', 'soft drink', 'coffee', 'tea'],
    src: '/category/beverages.png',
  },
  {
    keywords: ['breakfast', 'cereal', 'grain', 'rice', 'flour', 'noodle', 'pasta', 'bread', 'oat'],
    src: '/category/breakfastandcereals.png',
  },
  {
    keywords: ['canned', 'preserved', 'tin', 'pickle', 'jam', 'conserve'],
    src: '/category/cannedandpreservedfood.png',
  },
];

function getCategoryImage(name: string): string | null {
  const lower = name.toLowerCase();
  for (const { keywords, src } of CATEGORY_IMAGE_MAP) {
    if (keywords.some((kw) => lower.includes(kw))) return src;
  }
  return null;
}

function CategoriesSection() {
  const { data, isLoading } = useCategories({ page: 1, limit: 50 });

  const topCategories = data?.data?.filter((c) => !c.parentName).slice(0, 8) ?? [];

  return (
    <section className="bg-white py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Category strip — horizontal scroll on mobile, evenly spaced on desktop */}
        {isLoading ? (
          <div className="flex justify-between gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-3">
                <Skeleton className="size-16 rounded-full sm:size-18" />
                <Skeleton className="h-3.5 w-14 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:overflow-visible lg:px-0">
            <div className="flex items-start gap-8 pb-2 sm:gap-12 lg:justify-between lg:gap-0">
              {topCategories.map((cat) => {
                const imageSrc = getCategoryImage(cat.categoryName);
                const Icon = getCategoryIcon(cat.categoryName);
                return (
                  <Link
                    key={cat.categoryId}
                    href={`/browse?categoryId=${cat.categoryId}`}
                    className="group flex shrink-0 flex-col items-center gap-2.5"
                  >
                    {/* Circle */}
                    <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-gray-100 transition-all duration-200 group-hover:bg-gray-200 group-hover:shadow-md sm:size-18">
                      {imageSrc ? (
                        <img
                          src={imageSrc}
                          alt={cat.categoryName}
                          className="size-11 object-contain transition-transform duration-200 group-hover:scale-110 sm:size-13"
                        />
                      ) : (
                        <Icon
                          className="size-7 text-gray-800 transition-transform duration-200 group-hover:scale-110 sm:size-8"
                          strokeWidth={1.5}
                        />
                      )}
                    </div>
                    {/* Label */}
                    <span className="max-w-18 text-center text-[12px] font-semibold leading-tight text-gray-900 sm:max-w-20 sm:text-[13px]">
                      {cat.categoryName}
                    </span>
                  </Link>
                );
              })}

              {/* All Category — last item */}
              <Link
                href="/categories"
                className="group flex shrink-0 flex-col items-center gap-2.5"
              >
                <div className="flex size-16 items-center justify-center rounded-full border border-gray-200 bg-gray-50 transition-all duration-200 group-hover:bg-gray-200 group-hover:shadow-md sm:size-18">
                  <LayoutGrid
                    className="size-7 text-gray-500 transition-transform duration-200 group-hover:scale-110 sm:size-8"
                    strokeWidth={1.5}
                  />
                </div>
                <span className="text-center text-[12px] font-semibold leading-tight text-gray-900 sm:text-[13px]">
                  All Category
                </span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function FeaturedProducts() {
  const { data, isLoading } = useFeaturedProducts(8);

  const products = data ?? [];

  // Don't render section if there's no data and we're done loading
  if (!isLoading && products.length === 0) return null;

  return (
    <section className="bg-[#F8F8F6] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* ── Section heading ── */}
        <div className="mb-7 flex items-end justify-between sm:mb-9">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.13em] text-primary">
              Top Picks
            </p>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight tracking-tight text-slate-900 sm:text-[2rem]">
              Popular Products
            </h2>
            <p className="mt-1.5 text-[13px] text-slate-500">
              Most tracked by shoppers across Malaysia.
            </p>
          </div>
          <Link
            href="/browse?sort=price_asc"
            className="hidden shrink-0 items-center gap-1.5 text-[13px] font-semibold text-slate-700 transition-colors hover:text-primary sm:flex"
          >
            View all
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {/* ── Product grid ── */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-[22px] border border-slate-200 bg-white p-3.5 sm:p-4"
                >
                  <Skeleton className="aspect-square w-full rounded-[18px]" />
                  <div className="mt-3 space-y-2.5">
                    <Skeleton className="h-4 w-5/6 rounded" />
                    <Skeleton className="h-4 w-2/3 rounded" />
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-5 w-20 rounded-full" />
                      <Skeleton className="h-5 w-16 rounded" />
                    </div>
                  </div>
                </div>
              ))
            : products.map((product) => (
                <Link
                  key={product.productId}
                  href={`/products/${product.productId}`}
                  className="group relative flex flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_8px_24px_rgba(0,0,0,0.1)] sm:p-4"
                >
                  {/* ── Accent bar ── */}
                  <div className="absolute inset-x-0 top-0 h-1 bg-primary/10 transition-colors group-hover:bg-primary/30" />

                  {/* ── Product image ── */}
                  <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[18px] border border-primary/10 bg-white">
                    {product.isAidEligible && (
                      <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-pink-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        MyKasih
                      </span>
                    )}
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-[90%] w-[90%] object-contain transition-transform duration-300 group-hover:scale-[1.04]"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                          const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <span
                      className="select-none text-[56px] leading-none"
                      style={{ display: product.imageUrl ? 'none' : 'flex' }}
                    >
                      {product.name.charAt(0).toUpperCase()}
                    </span>
                  </div>

                  {/* ── Card body ── */}
                  <div className="mt-3 flex flex-1 flex-col gap-2.5">
                    {/* Product name */}
                    <p className="line-clamp-2 text-[14px] font-bold leading-snug tracking-tight text-slate-900 sm:text-[15px]">
                      {product.name}
                    </p>

                    {/* Meta row: category + price */}
                    <div className="mt-auto flex items-center justify-between gap-2">
                      {product.categoryName ? (
                        <span className="max-w-[60%] truncate rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                          {product.categoryName}
                        </span>
                      ) : (
                        <span />
                      )}
                      {product.cheapestPrice != null ? (
                        <span className="shrink-0 text-[16px] font-extrabold tracking-tight text-primary sm:text-[17px]">
                          {formatPrice(Number(product.cheapestPrice))}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">No price</span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
        </div>

        {/* Mobile "view all" */}
        <div className="mt-6 text-center sm:hidden">
          <Link
            href="/browse?sort=price_asc"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-primary"
          >
            View all products
            <ArrowRight className="size-3.5" />
          </Link>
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
