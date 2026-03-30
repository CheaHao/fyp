'use client';

import Link from 'next/link';
import {
  Apple,
  Baby,
  BookOpen,
  CarFront,
  Gamepad2,
  HeartPulse,
  House,
  Monitor,
  Package,
  Shirt,
  ShoppingBasket,
  Sparkles,
} from 'lucide-react';

import type { Category } from '@/types';
import { cn } from '@/lib/utils';

type CategoryVisual = {
  icon: React.ComponentType<{ className?: string }>;
  iconWrapClassName: string;
  helper: string;
};

const categoryVisuals: Array<{ match: RegExp; visual: CategoryVisual }> = [
  {
    match: /(fruit|vegetable|produce|fresh|food|grocery)/i,
    visual: {
      icon: Apple,
      iconWrapClassName: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
      helper: 'Browse fresh picks',
    },
  },
  {
    match: /(milk|dairy|butter|cheese|yogurt|egg|bread|rice|cereal|noodle|pasta)/i,
    visual: {
      icon: ShoppingBasket,
      iconWrapClassName: 'bg-amber-50 text-amber-700 ring-amber-100',
      helper: 'Compare pantry staples',
    },
  },
  {
    match: /(baby|infant)/i,
    visual: {
      icon: Baby,
      iconWrapClassName: 'bg-sky-50 text-sky-700 ring-sky-100',
      helper: 'Essentials for families',
    },
  },
  {
    match: /(health|beauty|personal|care|medicine|vitamin)/i,
    visual: {
      icon: HeartPulse,
      iconWrapClassName: 'bg-rose-50 text-rose-700 ring-rose-100',
      helper: 'Self-care and wellness',
    },
  },
  {
    match: /(home|living|cleaning|household|appliance)/i,
    visual: {
      icon: House,
      iconWrapClassName: 'bg-orange-50 text-orange-700 ring-orange-100',
      helper: 'Home essentials',
    },
  },
  {
    match: /(computer|laptop|mobile|phone|accessories|tech)/i,
    visual: {
      icon: Monitor,
      iconWrapClassName: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
      helper: 'Devices and accessories',
    },
  },
  {
    match: /(fashion|shoe|bag|clothes|wear)/i,
    visual: {
      icon: Shirt,
      iconWrapClassName: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100',
      helper: 'Style and everyday wear',
    },
  },
  {
    match: /(game|book|hobby|toy|sport)/i,
    visual: {
      icon: Gamepad2,
      iconWrapClassName: 'bg-violet-50 text-violet-700 ring-violet-100',
      helper: 'Leisure and lifestyle',
    },
  },
  {
    match: /(auto|car|motor)/i,
    visual: {
      icon: CarFront,
      iconWrapClassName: 'bg-cyan-50 text-cyan-700 ring-cyan-100',
      helper: 'On-the-road essentials',
    },
  },
  {
    match: /(book|education|stationery)/i,
    visual: {
      icon: BookOpen,
      iconWrapClassName: 'bg-blue-50 text-blue-700 ring-blue-100',
      helper: 'Learning and reading',
    },
  },
  {
    match: /(beauty|premium|special)/i,
    visual: {
      icon: Sparkles,
      iconWrapClassName: 'bg-pink-50 text-pink-700 ring-pink-100',
      helper: 'Premium picks',
    },
  },
];

function getCategoryVisual(category: Category): CategoryVisual {
  const matched = categoryVisuals.find((entry) => entry.match.test(category.categoryName));

  if (matched) return matched.visual;

  return {
    icon: Package,
    iconWrapClassName: 'bg-slate-100 text-slate-700 ring-slate-200',
    helper: category.parentName ?? 'Browse products',
  };
}

interface CategoryCardProps {
  category: Category;
}

export function CategoryCard({ category }: CategoryCardProps) {
  const visual = getCategoryVisual(category);
  const Icon = visual.icon;

  return (
    <Link
      href={`/search?categoryId=${category.categoryId}&categoryName=${encodeURIComponent(category.categoryName)}`}
      className="group relative flex min-h-[220px] flex-col rounded-[1.65rem] border border-border/90 bg-background p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.24)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
    >
      <div className="pointer-events-none absolute right-5 top-5 h-16 w-16 rounded-full bg-primary/6 opacity-0 blur-2xl transition-opacity duration-200 group-hover:opacity-100" />

      <div className="flex flex-1 flex-col">
        <div
          className={cn(
            'flex size-14 items-center justify-center rounded-2xl ring-1 transition-transform duration-200 group-hover:scale-105',
            visual.iconWrapClassName,
          )}
        >
          <Icon className="size-6" />
        </div>

        <div className="mt-6 space-y-2">
          <h3 className="text-lg font-semibold tracking-tight text-foreground">
            {category.categoryName}
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {category.parentName ?? visual.helper}
          </p>
        </div>

        <div className="mt-auto pt-6">
          <div className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
            Explore category
          </div>
        </div>
      </div>
    </Link>
  );
}
