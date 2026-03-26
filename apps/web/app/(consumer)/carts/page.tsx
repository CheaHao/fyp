'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Loader2,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';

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
        title="Build baskets before you buy"
        description="Create reusable plans for weekly runs, quick refills, or special trips, then compare totals across stores when you are ready to check out."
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
            hint: 'Items currently staged inside your visible plans.',
            icon: BarChart3,
            tone: 'sky',
          },
          {
            label: 'Open plans',
            value: formatNumber(activeCarts),
            hint: 'Plans that are still active and ready for comparison.',
            icon: Plus,
            tone: 'mint',
          },
        ]}
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[1.5rem] border border-white/70 bg-white/72 p-4 dark:border-white/10 dark:bg-white/6">
            <p className="text-sm leading-6 text-muted-foreground">
              The redesigned cart view makes every plan feel like a working shopping brief instead
              of a plain list. Create one cart for weekly staples and another for higher-spend bulk
              trips so comparisons stay clean.
            </p>
          </div>
          <div className="rounded-[1.5rem] bg-[linear-gradient(135deg,rgba(14,165,233,0.14),rgba(249,115,22,0.14))] p-4">
            <div className="text-sm font-medium">Best workflow</div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Add items here, then open the comparison view from a cart once it has products inside.
            </p>
          </div>
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title="Your plans"
        description="Every cart is now presented like a polished card, with status, item count, and the latest activity."
      >
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-48 rounded-[1.75rem]" />
            ))}
          </div>
        ) : carts.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <ShoppingCart className="size-7 text-muted-foreground/70" />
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
                className="group relative rounded-[1.75rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6"
              >
                <Link href={`/carts/${cart.cartId}`}>
                  <CardContent className="cursor-pointer space-y-4 pt-5 pb-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex size-11 items-center justify-center rounded-[1.15rem] bg-primary/10 text-primary">
                          <ShoppingCart className="size-5" />
                        </div>
                        <h3 className="text-base font-semibold leading-snug">{cart.name}</h3>
                      </div>
                      <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                        {cart.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-[1.1rem] bg-muted/45 p-3">
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Items
                        </p>
                        <p className="mt-2 text-xl font-semibold">{formatNumber(cart.itemCount)}</p>
                      </div>
                      <div className="rounded-[1.1rem] bg-muted/45 p-3">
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
                        className="rounded-full bg-white/90 shadow-sm"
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
