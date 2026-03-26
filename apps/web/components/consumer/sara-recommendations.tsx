'use client';

import { useState } from 'react';
import { Loader2, Sparkles, Wallet } from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useSaraRecommendations } from '@/hooks/use-aid';
import { useAidSupermarketEligibility } from '@/hooks/use-aid';
import { SaraProductCard } from '@/components/consumer/sara-product-card';
import type { SaraBasketResponse } from '@/types';

interface SaraRecommendationsProps {
  programId: string;
}

const PRIORITY_OPTIONS = [
  { value: 'price', label: 'Lowest Price' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'variety', label: 'Variety' },
  { value: 'balanced', label: 'Balanced' },
];

const DIETARY_OPTIONS = [
  'halal',
  'vegetarian',
  'no-pork',
  'no-alcohol',
  'gluten-free',
  'dairy-free',
];

export function SaraRecommendations({ programId }: SaraRecommendationsProps) {
  const [budget, setBudget] = useState(50);
  const [supermarketId, setSupermarketId] = useState('');
  const [priority, setPriority] = useState('balanced');
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);
  const [result, setResult] = useState<SaraBasketResponse | null>(null);

  const { data: supermarkets } = useAidSupermarketEligibility(programId);
  const eligibleSupermarkets = (supermarkets as any)?.data ?? supermarkets ?? [];
  const sara = useSaraRecommendations(programId);

  const toggleDietaryTag = (tag: string) => {
    setDietaryTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleGetRecommendations = () => {
    sara.mutate(
      {
        budget,
        supermarketId: supermarketId || undefined,
        priority,
        dietaryTags: dietaryTags.length > 0 ? dietaryTags : undefined,
      },
      {
        onSuccess: (data) => {
          const res = (data as any)?.data ?? data;
          setResult(res);
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="flex items-center justify-center size-9 rounded-lg bg-pink-100 dark:bg-pink-900/30">
              <Sparkles className="size-5 text-pink-600 dark:text-pink-400" />
            </div>
            SARA Smart Basket
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Get AI-powered product recommendations that fit your budget and preferences.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="sara-budget">Budget (RM)</Label>
              <Input
                id="sara-budget"
                type="number"
                min={1}
                step={5}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v ?? 'balanced')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Preferred Supermarket (optional)</Label>
              <Select value={supermarketId} onValueChange={(v) => setSupermarketId(v ?? '')}>
                <SelectTrigger>
                  <SelectValue placeholder="Any eligible supermarket" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Any</SelectItem>
                  {Array.isArray(eligibleSupermarkets) &&
                    eligibleSupermarkets
                      .filter((s: any) => s.eligible !== false)
                      .map((s: any) => (
                        <SelectItem key={s.supermarketId} value={s.supermarketId}>
                          {s.supermarketName ?? s.supermarketId}
                        </SelectItem>
                      ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Dietary Preferences</Label>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((tag) => (
                <Badge
                  key={tag}
                  variant={dietaryTags.includes(tag) ? 'default' : 'outline'}
                  className="cursor-pointer capitalize"
                  onClick={() => toggleDietaryTag(tag)}
                >
                  {tag}
                </Badge>
              ))}
            </div>
          </div>

          <Button
            onClick={handleGetRecommendations}
            disabled={sara.isPending || budget <= 0}
            className="w-full sm:w-auto"
          >
            {sara.isPending ? (
              <Loader2 className="size-4 mr-1.5 animate-spin" />
            ) : (
              <Sparkles className="size-4 mr-1.5" />
            )}
            Get Recommendations
          </Button>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="rounded-2xl shadow-sm">
              <CardContent className="pt-5 pb-4 text-center">
                <Wallet className="mx-auto size-5 text-primary mb-1" />
                <div className="text-xl font-bold text-primary">
                  RM{Number(result.totalCost).toFixed(2)}
                </div>
                <p className="text-xs text-muted-foreground">Total Cost</p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl shadow-sm">
              <CardContent className="pt-5 pb-4 text-center">
                <div className="text-xl font-bold text-green-600">
                  RM{Number(result.remainingBudget).toFixed(2)}
                </div>
                <p className="text-xs text-muted-foreground">Remaining Budget</p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl shadow-sm">
              <CardContent className="pt-5 pb-4 text-center">
                <div className="text-xl font-bold">{result.products.length}</div>
                <p className="text-xs text-muted-foreground">Products Recommended</p>
              </CardContent>
            </Card>
          </div>

          {result.supermarkets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-muted-foreground">Available at:</span>
              {result.supermarkets.map((s) => (
                <Badge key={s.supermarketId} variant="outline">
                  {s.supermarketName}
                </Badge>
              ))}
            </div>
          )}

          {result.products.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {result.products.map((product, i) => (
                <SaraProductCard key={product.productId} product={product} rank={i + 1} />
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">
                No recommendations found for this budget and filters. Try adjusting your
                preferences.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
