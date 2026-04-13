'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useCategories } from '@/hooks/use-categories';
import { useProducts } from '@/hooks/use-products';
import { usePricePredictions } from '@/hooks/use-pricing';
import { formatPrice } from '@/lib/utils';

export default function PredictionsPage() {
  const [categoryId, setCategoryId] = useState('');
  const [nameSearch, setNameSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [viewId, setViewId] = useState('');

  const { data: categoriesRes } = useCategories({ limit: 200 });
  const categories = categoriesRes?.data ?? [];

  const { data: productsRes } = useProducts({
    categoryId: categoryId || undefined,
    limit: 200,
  });
  const allProducts = productsRes?.data ?? [];

  const filteredProducts = useMemo(() => {
    if (!nameSearch.trim()) return allProducts;
    const q = nameSearch.toLowerCase();
    return allProducts.filter((p) => p.name.toLowerCase().includes(q));
  }, [allProducts, nameSearch]);

  const { data: predictionsRes, isLoading } = usePricePredictions(viewId);
  const predictions = predictionsRes?.data ?? [];

  function handleSearch() {
    setViewId(selectedProductId);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Price Predictions" description="View forecast predictions for products" />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Category</Label>
          <Select
            value={categoryId || 'all'}
            onValueChange={(v) => {
              setCategoryId(v === 'all' || v === null ? '' : v);
              setSelectedProductId('');
              setViewId('');
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All Categories" />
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

        <div className="space-y-1">
          <Label className="text-xs">Product Name</Label>
          <Input
            className="w-56"
            placeholder="Search product name…"
            value={nameSearch}
            onChange={(e) => {
              setNameSearch(e.target.value);
              setSelectedProductId('');
              setViewId('');
            }}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Product</Label>
          <Select
            value={selectedProductId || '_none'}
            onValueChange={(v) => setSelectedProductId(v === '_none' || v === null ? '' : v)}
            disabled={filteredProducts.length === 0}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select a product" />
            </SelectTrigger>
            <SelectContent>
              {filteredProducts.map((p) => (
                <SelectItem key={p.productId} value={p.productId}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button variant="outline" onClick={handleSearch} disabled={!selectedProductId}>
          View Predictions
        </Button>
      </div>

      {viewId && (
        <>
          {isLoading && <p className="text-muted-foreground text-sm">Loading…</p>}
          {!isLoading && predictions.length === 0 && (
            <p className="text-muted-foreground text-sm">No predictions found for this product.</p>
          )}
          {predictions.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {predictions.map((p) => {
                const pctChange = parseFloat(p.pctChange);
                return (
                  <Card key={p.pricePredictionId}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{p.horizonDays}-day Forecast</CardTitle>
                      <CardDescription>
                        {p.modelName} v{p.modelVersion}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Target Date</span>
                          <span>{format(new Date(p.targetDate), 'MMM dd, yyyy')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Base Price</span>
                          <span>{formatPrice(parseFloat(p.basePrice))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Predicted</span>
                          <span className="font-semibold">{formatPrice(parseFloat(p.yhat))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Range</span>
                          <span>
                            {p.yhatLower && p.yhatUpper
                              ? `${formatPrice(parseFloat(p.yhatLower))} – ${formatPrice(parseFloat(p.yhatUpper))}`
                              : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Change</span>
                          <span
                            className={`font-semibold ${pctChange > 0 ? 'text-red-600' : pctChange < 0 ? 'text-green-600' : ''}`}
                          >
                            {pctChange > 0 ? '+' : ''}
                            {pctChange.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {!viewId && (
        <p className="text-muted-foreground text-sm">Select a product to view predictions.</p>
      )}
    </div>
  );
}
