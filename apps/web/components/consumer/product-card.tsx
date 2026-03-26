'use client';

import Link from 'next/link';
import { ArrowRight, Sparkles, Tag } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatPrice } from '@/lib/utils';
import type { SearchProductResult } from '@/types';

interface ProductCardProps {
  product: SearchProductResult;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <Link href={`/products/${product.productId}`}>
      <Card className="group h-full cursor-pointer rounded-[1.75rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-lg dark:border-white/10 dark:bg-white/6">
        <CardContent className="space-y-4 pt-5 pb-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex size-11 items-center justify-center rounded-[1.1rem] bg-primary/10 text-primary">
                <Tag className="size-4" />
              </div>
              <h3 className="text-base font-semibold leading-snug line-clamp-2">{product.name}</h3>
            </div>
            {product.isAidEligible ? (
              <Badge
                variant="secondary"
                className="shrink-0 rounded-full border-0 bg-pink-100 text-[10px] uppercase text-pink-700 dark:bg-pink-900/30 dark:text-pink-300"
              >
                <Sparkles className="mr-1 size-3" />
                Aid
              </Badge>
            ) : null}
          </div>

          <p className="text-sm text-muted-foreground">{product.brand ?? 'Brand not specified'}</p>

          <div className="flex flex-wrap items-center gap-2">
            {product.categoryName ? (
              <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                {product.categoryName}
              </Badge>
            ) : null}
            {product.unitSize ? (
              <span className="text-[11px] text-muted-foreground">
                {product.unitLabel ?? ''} {product.unitSize}
              </span>
            ) : null}
          </div>

          <div className="rounded-[1.25rem] bg-muted/45 p-4">
            {product.lowestPrice !== null ? (
              <div className="space-y-1">
                <span className="text-2xl font-semibold tracking-tight text-primary">
                  {formatPrice(Number(product.lowestPrice))}
                </span>
                {product.supermarketName ? (
                  <p className="text-sm text-muted-foreground">Best price at {product.supermarketName}</p>
                ) : null}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No price data available yet</span>
            )}
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Open product details</span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
