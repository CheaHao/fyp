'use client';

import { CategoryGrid } from '@/components/consumer/category-grid';
import { HeroSearch } from '@/components/consumer/hero-search';
import { RecentPurchases } from '@/components/consumer/recent-purchases';

export default function ConsumerDashboard() {
  return (
    <div className="space-y-8 pb-6">
      <HeroSearch />
      <CategoryGrid />
      <RecentPurchases />
    </div>
  );
}
