'use client';

import { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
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
import { useSearchProducts } from '@/hooks/use-search';
import type { CreateAlertRuleInput, UpdateAlertRuleInput } from '@/types';

interface AlertFormProps {
  mode: 'create' | 'edit';
  initialData?: {
    productId?: string;
    productName?: string;
    targetPrice?: number;
    direction?: string;
    cooldownMinutes?: number;
  };
  isPending: boolean;
  onSubmit: (data: CreateAlertRuleInput | UpdateAlertRuleInput) => void;
  onCancel: () => void;
}

export function AlertForm({ mode, initialData, isPending, onSubmit, onCancel }: AlertFormProps) {
  const [productId, setProductId] = useState(initialData?.productId ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [targetPrice, setTargetPrice] = useState(initialData?.targetPrice ?? 0);
  const [direction, setDirection] = useState(initialData?.direction ?? 'BELOW');
  const [cooldownMinutes, setCooldownMinutes] = useState(initialData?.cooldownMinutes ?? 60);

  const { data: searchData, isLoading: searching } = useSearchProducts({
    q: searchQuery,
    limit: 8,
  });
  const products = searchData?.pages.flatMap((p) => p.data) ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'create') {
      onSubmit({
        productId,
        targetPrice,
        direction: direction as 'ABOVE' | 'BELOW',
        cooldownMinutes,
      } as CreateAlertRuleInput);
    } else {
      onSubmit({
        targetPrice,
        direction: direction as 'ABOVE' | 'BELOW',
        cooldownMinutes,
      } as UpdateAlertRuleInput);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === 'create' && (
        <div className="space-y-1.5">
          <Label>Product</Label>
          {productId ? (
            <div className="flex items-center gap-2">
              <p className="text-sm">{initialData?.productName ?? 'Selected'}</p>
              <Button type="button" variant="ghost" size="sm" onClick={() => setProductId('')}>
                Change
              </Button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search for a product…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {searchQuery.length >= 2 && (
                <div className="max-h-36 overflow-y-auto border rounded-md">
                  {searching ? (
                    <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                      <Loader2 className="size-4 mr-2 animate-spin" />
                      Searching…
                    </div>
                  ) : products.length === 0 ? (
                    <p className="text-center py-4 text-sm text-muted-foreground">
                      No products found
                    </p>
                  ) : (
                    <div className="divide-y">
                      {products.map((p) => (
                        <button
                          key={p.productId}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                          onClick={() => {
                            setProductId(p.productId);
                            setSearchQuery('');
                          }}
                        >
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {p.lowestPrice !== null
                              ? `Current: RM${Number(p.lowestPrice).toFixed(2)}`
                              : 'No price data'}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Target Price (RM)</Label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={targetPrice || ''}
            onChange={(e) => setTargetPrice(Number(e.target.value))}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Direction</Label>
          <Select value={direction} onValueChange={(v) => setDirection(v ?? 'BELOW')}>
            <SelectTrigger className="w-full">
              <SelectValue>{direction === 'BELOW' ? 'Drops below' : 'Goes above'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="BELOW">Drops below</SelectItem>
              <SelectItem value="ABOVE">Goes above</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Cooldown (minutes)</Label>
        <Input
          type="number"
          min="0"
          value={cooldownMinutes}
          onChange={(e) => setCooldownMinutes(Number(e.target.value))}
        />
        <p className="text-xs text-muted-foreground">Minimum time between alert notifications</p>
      </div>

      <div className="flex gap-2 justify-end pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isPending || (mode === 'create' && !productId) || !targetPrice}
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 mr-2 animate-spin" />
              Saving…
            </>
          ) : mode === 'create' ? (
            'Create Alert'
          ) : (
            'Update Alert'
          )}
        </Button>
      </div>
    </form>
  );
}
