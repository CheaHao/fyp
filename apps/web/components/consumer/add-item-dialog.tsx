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
import { Plus, Search, Loader2 } from 'lucide-react';
import { useSearchProducts } from '@/hooks/use-search';
import { useAddCartItem } from '@/hooks/use-carts';

interface AddItemDialogProps {
  cartId: string;
}

export function AddItemDialog({ cartId }: AddItemDialogProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const { data: searchData, isLoading: searching } = useSearchProducts({
    q: query,
    limit: 10,
  });
  const addItem = useAddCartItem();

  const products = searchData?.pages.flatMap((p) => p.data) ?? [];

  const handleAdd = () => {
    if (!selectedProductId) return;
    addItem.mutate(
      { cartId, data: { productId: selectedProductId, quantity } },
      {
        onSuccess: () => {
          setOpen(false);
          setQuery('');
          setSelectedProductId(null);
          setQuantity(1);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="size-4 mr-1.5" />
          Add Item
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Product to Cart</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-1.5">
            <Label>Search Products</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Type to search…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedProductId(null);
                }}
                className="pl-9"
              />
            </div>
          </div>

          {query.length >= 2 && (
            <div className="max-h-48 overflow-y-auto border rounded-md">
              {searching ? (
                <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Searching…
                </div>
              ) : products.length === 0 ? (
                <p className="text-center py-6 text-sm text-muted-foreground">No products found</p>
              ) : (
                <div className="divide-y">
                  {products.map((p) => (
                    <button
                      key={p.productId}
                      type="button"
                      className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                        selectedProductId === p.productId
                          ? 'bg-primary/5 border-l-2 border-primary'
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => setSelectedProductId(p.productId)}
                    >
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.brand && `${p.brand} · `}
                        {p.lowestPrice !== null
                          ? `RM${Number(p.lowestPrice).toFixed(2)}`
                          : 'No price'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {selectedProductId && (
            <div className="space-y-1.5">
              <Label>Quantity</Label>
              <Input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-24"
              />
            </div>
          )}

          <Button
            onClick={handleAdd}
            disabled={!selectedProductId || addItem.isPending}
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
