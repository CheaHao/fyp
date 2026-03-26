'use client';

import { X } from 'lucide-react';

import { useAidPrograms } from '@/hooks/use-aid';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SearchProductsParams } from '@/types';

interface SearchFiltersProps {
  filters: SearchProductsParams;
  onChange: (filters: Partial<SearchProductsParams>) => void;
  onReset: () => void;
}

export function SearchFilters({ filters, onChange, onReset }: SearchFiltersProps) {
  const { data: categoriesData } = useCategories({ limit: 100 });
  const { data: supermarketsData } = useSupermarkets({ limit: 100 });
  const { data: aidData } = useAidPrograms({ limit: 50 });

  const categories = categoriesData?.data ?? [];
  const supermarkets = supermarketsData?.data ?? [];
  const aidPrograms = aidData?.data ?? [];

  const hasFilters = Boolean(
    filters.categoryId ||
      filters.supermarketId ||
      filters.aidProgramId ||
      filters.minPrice !== undefined ||
      filters.maxPrice !== undefined ||
      filters.sort,
  );

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Category
        </Label>
        <Select
          value={filters.categoryId ?? 'all'}
          onValueChange={(value) =>
            onChange({ categoryId: value === 'all' ? undefined : (value ?? undefined) })
          }
        >
          <SelectTrigger className="h-11 w-full rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8">
            <SelectValue placeholder="All categories">
              {filters.categoryId
                ? (categories.find((category) => category.categoryId === filters.categoryId)
                    ?.categoryName ?? 'All')
                : 'All categories'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.categoryId} value={category.categoryId}>
                {category.categoryName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Supermarket
        </Label>
        <Select
          value={filters.supermarketId ?? 'all'}
          onValueChange={(value) =>
            onChange({ supermarketId: value === 'all' ? undefined : (value ?? undefined) })
          }
        >
          <SelectTrigger className="h-11 w-full rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8">
            <SelectValue placeholder="All supermarkets">
              {filters.supermarketId
                ? (supermarkets.find(
                    (supermarket) => supermarket.supermarketId === filters.supermarketId,
                  )?.name ?? 'All')
                : 'All supermarkets'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All supermarkets</SelectItem>
            {supermarkets.map((supermarket) => (
              <SelectItem key={supermarket.supermarketId} value={supermarket.supermarketId}>
                {supermarket.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Aid program
        </Label>
        <Select
          value={filters.aidProgramId ?? 'all'}
          onValueChange={(value) =>
            onChange({ aidProgramId: value === 'all' ? undefined : (value ?? undefined) })
          }
        >
          <SelectTrigger className="h-11 w-full rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8">
            <SelectValue placeholder="All programs">
              {filters.aidProgramId
                ? (aidPrograms.find((program) => program.aidProgramId === filters.aidProgramId)
                    ?.name ?? 'All')
                : 'All programs'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All programs</SelectItem>
            {aidPrograms.map((program) => (
              <SelectItem key={program.aidProgramId} value={program.aidProgramId}>
                {program.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Price range (RM)
        </Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Min"
            value={filters.minPrice ?? ''}
            onChange={(event) =>
              onChange({ minPrice: event.target.value ? Number(event.target.value) : undefined })
            }
            className="h-11 rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Max"
            value={filters.maxPrice ?? ''}
            onChange={(event) =>
              onChange({ maxPrice: event.target.value ? Number(event.target.value) : undefined })
            }
            className="h-11 rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Sort by
        </Label>
        <Select
          value={filters.sort ?? 'relevance'}
          onValueChange={(value) =>
            onChange({ sort: value === 'relevance' ? undefined : (value ?? undefined) })
          }
        >
          <SelectTrigger className="h-11 w-full rounded-[1rem] border-white/70 bg-white/88 shadow-sm dark:border-white/10 dark:bg-white/8">
            <SelectValue placeholder="Relevance">
              {
                {
                  relevance: 'Relevance',
                  'price-asc': 'Price: Low to High',
                  'price-desc': 'Price: High to Low',
                  name: 'Name: A-Z',
                }[filters.sort ?? 'relevance']
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="relevance">Relevance</SelectItem>
            <SelectItem value="price-asc">Price: Low to High</SelectItem>
            <SelectItem value="price-desc">Price: High to Low</SelectItem>
            <SelectItem value="name">Name: A-Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {hasFilters ? (
        <Button variant="ghost" size="sm" className="w-full rounded-[1rem]" onClick={onReset}>
          <X className="mr-1.5 size-3.5" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
