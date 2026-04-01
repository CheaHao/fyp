'use client';

import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories } from '@/hooks/use-categories';

export default function CategoriesPage() {
  const { data, isLoading } = useCategories({ page: 1, limit: 100 });

  const categories = data?.data ?? [];
  const topLevel = categories.filter((c) => !c.parentName);
  const childMap = new Map<string, typeof categories>();
  for (const cat of categories) {
    if (cat.parentName) {
      const parent = topLevel.find((p) => p.categoryName === cat.parentName);
      if (parent) {
        const children = childMap.get(parent.categoryId) ?? [];
        children.push(cat);
        childMap.set(parent.categoryId, children);
      }
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
        All Categories
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">Browse products by category</p>

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topLevel.map((cat) => {
            const children = childMap.get(cat.categoryId) ?? [];
            return (
              <div key={cat.categoryId} className="rounded-lg border border-border bg-card p-4">
                <Link
                  href={`/browse?categoryId=${cat.categoryId}`}
                  className="text-base font-semibold hover:text-primary"
                >
                  {cat.categoryName}
                </Link>
                {children.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {children.map((child) => (
                      <li key={child.categoryId}>
                        <Link
                          href={`/browse?categoryId=${child.categoryId}`}
                          className="text-sm text-muted-foreground hover:text-foreground"
                        >
                          {child.categoryName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
