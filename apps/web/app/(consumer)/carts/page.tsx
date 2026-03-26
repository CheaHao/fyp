'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, ShoppingCart, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCarts, useCreateCart, useDeleteCart } from '@/hooks/use-carts';

export default function CartsPage() {
  const { data, isLoading } = useCarts();
  const createCart = useCreateCart();
  const deleteCart = useDeleteCart();
  const [createOpen, setCreateOpen] = useState(false);
  const [cartName, setCartName] = useState('');

  const carts = data?.data ?? [];

  const handleCreate = () => {
    if (!cartName.trim()) return;
    createCart.mutate(
      { name: cartName.trim() },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setCartName('');
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Shopping Carts</h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">
            Plan your shopping and compare prices
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="size-4 mr-1.5" />
              New Cart
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Cart</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>Cart Name</Label>
                <Input
                  placeholder="e.g. Weekly Groceries"
                  value={cartName}
                  onChange={(e) => setCartName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                />
              </div>
              <Button
                onClick={handleCreate}
                disabled={!cartName.trim() || createCart.isPending}
                className="w-full"
              >
                {createCart.isPending ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Creating…
                  </>
                ) : (
                  'Create Cart'
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : carts.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
            <ShoppingCart className="size-7 text-muted-foreground/60" />
          </div>
          <p className="mt-4 font-medium text-foreground">No carts yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one to start planning your shopping.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {carts.map((cart) => (
            <Card
              key={cart.cartId}
              className="relative group rounded-2xl shadow-sm hover:shadow-md transition-all"
            >
              <Link href={`/carts/${cart.cartId}`}>
                <CardContent className="pt-5 pb-4 space-y-2 cursor-pointer">
                  <div className="flex items-start justify-between">
                    <h3 className="font-medium text-sm">{cart.name}</h3>
                    <Badge variant="outline" className="text-[10px]">
                      {cart.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Updated {new Date(cart.updatedAt).toLocaleDateString('en-MY')}
                  </p>
                </CardContent>
              </Link>
              <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete cart?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete &quot;{cart.name}&quot; and all its items.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteCart.mutate(cart.cartId)}>
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
