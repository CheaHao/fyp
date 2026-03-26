'use client';

import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { X } from 'lucide-react';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useAidPrograms } from '@/hooks/use-aid';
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

  const hasFilters = !!(
    filters.categoryId ||
    filters.supermarketId ||
    filters.aidProgramId ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined ||
    filters.sort
  );

  return (
    <div className="space-y-4">
      {/* Category */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Category</Label>
        <Select
          value={filters.categoryId ?? 'all'}
          onValueChange={(v) =>
            onChange({ categoryId: v === 'all' ? undefined : (v ?? undefined) })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Categories">
              {filters.categoryId
                ? (categories.find((c) => c.categoryId === filters.categoryId)?.categoryName ??
                  'All')
                : 'All Categories'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.categoryId} value={c.categoryId}>
                {c.categoryName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Supermarket */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Supermarket</Label>
        <Select
          value={filters.supermarketId ?? 'all'}
          onValueChange={(v) =>
            onChange({ supermarketId: v === 'all' ? undefined : (v ?? undefined) })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Supermarkets">
              {filters.supermarketId
                ? (supermarkets.find((s) => s.supermarketId === filters.supermarketId)?.name ??
                  'All')
                : 'All Supermarkets'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Supermarkets</SelectItem>
            {supermarkets.map((s) => (
              <SelectItem key={s.supermarketId} value={s.supermarketId}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Aid Program */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Aid Program</Label>
        <Select
          value={filters.aidProgramId ?? 'all'}
          onValueChange={(v) =>
            onChange({ aidProgramId: v === 'all' ? undefined : (v ?? undefined) })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All Programs">
              {filters.aidProgramId
                ? (aidPrograms.find((p) => p.aidProgramId === filters.aidProgramId)?.name ?? 'All')
                : 'All Programs'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Programs</SelectItem>
            {aidPrograms.map((p) => (
              <SelectItem key={p.aidProgramId} value={p.aidProgramId}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Price Range */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Price Range (RM)</Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Min"
            value={filters.minPrice ?? ''}
            onChange={(e) =>
              onChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })
            }
            className="h-8"
          />
          <span className="text-muted-foreground text-xs">–</span>
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Max"
            value={filters.maxPrice ?? ''}
            onChange={(e) =>
              onChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })
            }
            className="h-8"
          />
        </div>
      </div>

      {/* Sort */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Sort By</Label>
        <Select
          value={filters.sort ?? 'relevance'}
          onValueChange={(v) =>
            onChange({ sort: v === 'relevance' ? undefined : (v ?? undefined) })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Relevance">
              {
                {
                  relevance: 'Relevance',
                  'price-asc': 'Price: Low to High',
                  'price-desc': 'Price: High to Low',
                  name: 'Name: A–Z',
                }[filters.sort ?? 'relevance']
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="relevance">Relevance</SelectItem>
            <SelectItem value="price-asc">Price: Low to High</SelectItem>
            <SelectItem value="price-desc">Price: High to Low</SelectItem>
            <SelectItem value="name">Name: A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Reset */}
      {hasFilters && (
        <Button variant="ghost" size="sm" className="w-full" onClick={onReset}>
          <X className="size-3.5 mr-1.5" />
          Clear Filters
        </Button>
      )}
    </div>
  );
}
