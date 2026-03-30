'use client';

import Link from 'next/link';
import { Heart, Package } from 'lucide-react';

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
      <Card className="group h-full cursor-pointer rounded-2xl border border-border bg-background py-0 shadow-sm transition-all hover:border-primary/25 hover:shadow-md">
        <CardContent className="relative px-0">
          {product.isAidEligible ? (
            <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full bg-pink-600 px-2 py-1 text-[10px] font-semibold text-white">
              <Heart className="size-3 fill-current" />
              MyKasih
            </div>
          ) : null}

          <div className="flex h-40 items-center justify-center border-b border-border bg-white">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Package className="size-6" />
            </div>
          </div>

          <div className="space-y-2 bg-card px-4 py-3">
            {product.categoryName ? (
              <p className="text-[11px] leading-[14px] text-muted-foreground">
                {product.categoryName}
              </p>
            ) : null}

            <h3 className="line-clamp-2 text-sm font-medium leading-5">{product.name}</h3>

            <div className="flex flex-wrap items-center gap-2">
              {product.brand ? (
                <Badge variant="outline" className="rounded-full text-[10px]">
                  {product.brand}
                </Badge>
              ) : null}
              {product.unitSize ? (
                <span className="text-[11px] text-muted-foreground">
                  {product.unitLabel ?? ''} {product.unitSize}
                </span>
              ) : null}
            </div>

            {product.lowestPrice !== null ? (
              <div className="pt-1">
                <p className="text-base font-bold text-primary">
                  {formatPrice(Number(product.lowestPrice))}
                </p>
                {product.supermarketName ? (
                  <p className="text-xs text-muted-foreground">{product.supermarketName}</p>
                ) : null}
              </div>
            ) : (
              <p className="pt-1 text-xs text-muted-foreground">No price data available yet</p>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
