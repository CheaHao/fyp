'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { SearchProductResult } from '@/types';

interface ProductCardProps {
  product: SearchProductResult;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <Link href={`/products/${product.productId}`}>
      <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer h-full rounded-2xl shadow-sm">
        <CardContent className="pt-5 pb-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium text-sm leading-snug line-clamp-2">{product.name}</h3>
            {product.isAidEligible && (
              <Badge
                variant="secondary"
                className="shrink-0 text-[10px] bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400 border-0"
              >
                Aid
              </Badge>
            )}
          </div>

          {product.brand && <p className="text-xs text-muted-foreground">{product.brand}</p>}

          <div className="flex items-center gap-2 flex-wrap">
            {product.categoryName && (
              <Badge variant="outline" className="text-[10px]">
                {product.categoryName}
              </Badge>
            )}
            {product.unitSize && (
              <span className="text-[10px] text-muted-foreground">
                {product.unitLabel ?? ''} {product.unitSize}
              </span>
            )}
          </div>

          <div className="pt-1 flex items-baseline gap-1.5">
            {product.lowestPrice !== null ? (
              <>
                <span className="text-lg font-bold text-primary">
                  RM{Number(product.lowestPrice).toFixed(2)}
                </span>
                {product.supermarketName && (
                  <span className="text-xs text-muted-foreground">
                    at {product.supermarketName}
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm text-muted-foreground">No price data</span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
