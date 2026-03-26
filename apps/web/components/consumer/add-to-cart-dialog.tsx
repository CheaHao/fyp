'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShoppingCart, Loader2 } from 'lucide-react';
import { useCarts, useAddCartItem } from '@/hooks/use-carts';

interface AddToCartDialogProps {
  productId: string;
  productName: string;
  trigger?: React.ReactNode;
}

export function AddToCartDialog({ productId, productName, trigger }: AddToCartDialogProps) {
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [selectedCartId, setSelectedCartId] = useState<string | null>(null);
  const { data: cartsData, isLoading: cartsLoading } = useCarts();
  const addItem = useAddCartItem();

  const carts = cartsData?.data ?? [];

  const handleAdd = () => {
    if (!selectedCartId) return;
    addItem.mutate(
      { cartId: selectedCartId, data: { productId, quantity } },
      {
        onSuccess: () => {
          setOpen(false);
          setQuantity(1);
          setSelectedCartId(null);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <ShoppingCart className="size-4 mr-1.5" />
            Add to Cart
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to Cart</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{productName}</p>

        <div className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label className="text-sm">Select Cart</Label>
            {cartsLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading carts…
              </div>
            ) : carts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have no carts. Create one from the Carts page first.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {carts.map((cart) => (
                  <button
                    key={cart.cartId}
                    type="button"
                    className={`w-full text-left rounded-md border px-3 py-2 text-sm transition-colors ${
                      selectedCartId === cart.cartId
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/40'
                    }`}
                    onClick={() => setSelectedCartId(cart.cartId)}
                  >
                    {cart.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm">Quantity</Label>
            <Input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-24"
            />
          </div>

          <Button
            onClick={handleAdd}
            disabled={!selectedCartId || addItem.isPending}
            className="w-full"
          >
            {addItem.isPending ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" />
                Adding…
              </>
            ) : (
              'Add to Cart'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
