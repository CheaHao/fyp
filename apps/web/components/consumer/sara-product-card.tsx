'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { SaraBasketProduct } from '@/types';

interface SaraProductCardProps {
  product: SaraBasketProduct;
  rank: number;
}

export function SaraProductCard({ product, rank }: SaraProductCardProps) {
  return (
    <Link href={`/products/${product.productId}`}>
      <Card className="hover:border-pink-400/40 hover:shadow-md transition-all cursor-pointer h-full rounded-2xl shadow-sm">
        <CardContent className="pt-5 pb-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center size-7 rounded-lg bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400 text-xs font-bold shrink-0">
                {rank}
              </span>
              <h3 className="font-medium text-sm leading-snug line-clamp-2">
                {product.productName}
              </h3>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Star className="size-3.5 text-amber-500 fill-amber-500" />
              <span className="text-xs font-semibold">{product.score.toFixed(1)}</span>
            </div>
          </div>

          {product.brand && <p className="text-xs text-muted-foreground">{product.brand}</p>}

          {product.categoryName && (
            <Badge variant="outline" className="text-[10px]">
              {product.categoryName}
            </Badge>
          )}

          <div className="text-lg font-bold text-primary">RM{Number(product.price).toFixed(2)}</div>

          {product.reasons.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {product.reasons.map((reason, i) => (
                <Badge key={i} variant="secondary" className="text-[10px] font-normal">
                  {reason}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
