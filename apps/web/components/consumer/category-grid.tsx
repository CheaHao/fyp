'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { CategoryCard } from '@/components/consumer/category-card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';

export function CategoryGrid() {
  const { data, isLoading } = useCategories({ limit: 12 });
  const categories = data?.data ?? [];

  if (isLoading) {
    return (
      <div className="rounded-[2rem] border border-border bg-[linear-gradient(180deg,#ffffff_0%,#f8faf9_100%)] p-5 shadow-[0_20px_60px_-42px_rgba(15,23,42,0.24)] sm:p-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-8 w-52 rounded-full" />
          </div>
          <Skeleton className="h-10 w-32 rounded-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[220px] rounded-[1.65rem]" />
          ))}
        </div>
      </div>
    );
  }

  if (categories.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No categories available.</p>;
  }

  return (
    <div className="rounded-[2rem] border border-border bg-[linear-gradient(180deg,#ffffff_0%,#f8faf9_100%)] p-5 shadow-[0_20px_60px_-42px_rgba(15,23,42,0.24)] sm:p-6">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Browse by category
          </p>
          <div className="space-y-1">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground">
              Discover products with more confidence
            </h3>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              Start from a category when you want a quicker route into comparison, planning, and
              product discovery.
            </p>
          </div>
        </div>

        <Link
          href="/search"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground shadow-sm transition-all hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
        >
          See all products
          <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {categories.map((category) => (
          <CategoryCard key={category.categoryId} category={category} />
        ))}
      </div>
    </div>
  );
}
