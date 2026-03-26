'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CartItem } from '@/types';
import { useUpdateCartItem, useRemoveCartItem } from '@/hooks/use-carts';

interface CartItemRowProps {
  cartId: string;
  item: CartItem;
}

export function CartItemRow({ cartId, item }: CartItemRowProps) {
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();

  const setQuantity = (quantity: number) => {
    if (quantity < 1) return;
    updateItem.mutate({ cartId, itemId: item.cartItemId, data: { quantity } });
  };

  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.productName ?? 'Unknown product'}</p>
        <p className="text-xs text-muted-foreground">
          Added {new Date(item.createdAt).toLocaleDateString('en-MY')}
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          variant="outline"
          size="icon"
          className="size-7"
          disabled={item.quantity <= 1 || updateItem.isPending}
          onClick={() => setQuantity(item.quantity - 1)}
        >
          <Minus className="size-3" />
        </Button>
        <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
        <Button
          variant="outline"
          size="icon"
          className="size-7"
          disabled={updateItem.isPending}
          onClick={() => setQuantity(item.quantity + 1)}
        >
          <Plus className="size-3" />
        </Button>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="size-7 text-destructive shrink-0"
        disabled={removeItem.isPending}
        onClick={() => removeItem.mutate({ cartId, itemId: item.cartItemId })}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}
