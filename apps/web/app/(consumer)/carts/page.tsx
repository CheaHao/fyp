'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, Loader2, Plus, ShoppingCart, Trash2 } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useCarts, useCreateCart, useDeleteCart } from '@/hooks/use-carts';
import { formatNumber } from '@/lib/utils';

export default function CartsPage() {
  const { data, isLoading } = useCarts();
  const createCart = useCreateCart();
  const deleteCart = useDeleteCart();
  const [createOpen, setCreateOpen] = useState(false);
  const [cartName, setCartName] = useState('');

  const carts = data?.data ?? [];
  const totalItems = carts.reduce((sum, cart) => sum + cart.itemCount, 0);
  const activeCarts = carts.filter((cart) => cart.status.toLowerCase() !== 'archived').length;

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
      <ConsumerPageHeader
        badge="Shopping plans"
        title="Build shopping plans"
        description="Create reusable carts for weekly runs, quick refills, or special trips before you compare stores."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="lg">
                <Plus className="size-4" />
                New cart
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create cart</DialogTitle>
              </DialogHeader>
              <div className="mt-2 space-y-4">
                <div className="space-y-1.5">
                  <Label>Cart name</Label>
                  <Input
                    placeholder="Weekly groceries"
                    value={cartName}
                    onChange={(event) => setCartName(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && handleCreate()}
                  />
                </div>
                <Button
                  onClick={handleCreate}
                  disabled={!cartName.trim() || createCart.isPending}
                  className="w-full"
                >
                  {createCart.isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create cart'
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        }
        stats={[
          {
            label: 'Saved carts',
            value: formatNumber(data?.total ?? 0),
            hint: 'Reusable plans for comparing different store totals.',
            icon: ShoppingCart,
            tone: 'primary',
          },
          {
            label: 'Planned items',
            value: formatNumber(totalItems),
            hint: 'Items currently staged in your visible carts.',
            icon: BarChart3,
            tone: 'sky',
          },
          {
            label: 'Open plans',
            value: formatNumber(activeCarts),
            hint: 'Plans still ready for comparison.',
            icon: Plus,
            tone: 'mint',
          },
        ]}
      />

      <ConsumerSection
        title="Your plans"
        description="Open any cart to add items and compare totals."
      >
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : carts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-muted">
              <ShoppingCart className="size-7 text-muted-foreground" />
            </div>
            <p className="mt-5 text-lg font-semibold">No carts yet</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Create a plan to start comparing your weekly shopping trip.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {carts.map((cart) => (
              <Card
                key={cart.cartId}
                className="group relative rounded-2xl border border-border bg-background shadow-sm transition-all hover:border-primary/25 hover:shadow-md"
              >
                <Link href={`/carts/${cart.cartId}`}>
                  <CardContent className="cursor-pointer space-y-4 pt-5 pb-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                          <ShoppingCart className="size-5" />
                        </div>
                        <h3 className="text-base font-semibold leading-snug">{cart.name}</h3>
                      </div>
                      <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                        {cart.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-muted px-3 py-2.5">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Items
                        </p>
                        <p className="mt-2 text-xl font-semibold">{formatNumber(cart.itemCount)}</p>
                      </div>
                      <div className="rounded-xl bg-muted px-3 py-2.5">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Updated
                        </p>
                        <p className="mt-2 text-sm font-medium">
                          {new Date(cart.updatedAt).toLocaleDateString('en-MY')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">Open details and compare totals</p>
                      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                    </div>
                  </CardContent>
                </Link>

                <div className="absolute right-4 top-4 opacity-0 transition-opacity group-hover:opacity-100">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="rounded-full bg-background shadow-sm"
                        onClick={(event) => event.stopPropagation()}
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
      </ConsumerSection>
    </div>
  );
}
