'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, Pencil, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart, useUpdateCart } from '@/hooks/use-carts';
import { CartItemRow } from '@/components/consumer/cart-item-row';
import { AddItemDialog } from '@/components/consumer/add-item-dialog';

export default function CartDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useCart(id);
  const updateCart = useUpdateCart();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');

  const cart = data?.data;

  const startEditing = () => {
    if (!cart) return;
    setEditName(cart.name);
    setEditing(true);
  };

  const saveName = () => {
    if (!editName.trim()) return;
    updateCart.mutate(
      { id, data: { name: editName.trim() } },
      { onSuccess: () => setEditing(false) },
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!cart) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Cart not found</p>
        <Link href="/carts" className="text-sm text-primary hover:underline mt-2 inline-block">
          Back to carts
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/carts"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to carts
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          {editing ? (
            <div className="flex items-center gap-2">
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveName()}
                className="h-9 w-64"
                autoFocus
              />
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={saveName}
                disabled={updateCart.isPending}
              >
                <Check className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setEditing(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{cart.name}</h1>
              <Button variant="ghost" size="icon" className="size-7" onClick={startEditing}>
                <Pencil className="size-3.5" />
              </Button>
            </>
          )}
          <Badge variant="outline">{cart.status}</Badge>
        </div>
        <div className="flex gap-2">
          <AddItemDialog cartId={id} />
          {cart.items && cart.items.length > 0 && (
            <Link href={`/carts/${id}/compare`}>
              <Button variant="outline" size="sm">
                <BarChart3 className="size-4 mr-1.5" />
                Compare Prices
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Items */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Items ({cart.items?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {!cart.items || cart.items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No items in this cart. Add products to get started.
            </p>
          ) : (
            <div>
              {cart.items.map((item) => (
                <CartItemRow key={item.cartItemId} cartId={id} item={item} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
