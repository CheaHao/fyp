'use client';

import { useState } from 'react';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useStores } from '@/hooks/use-retailers';
import type { CreateSpendingInput } from '@/types';

interface SpendingFormProps {
  initialData?: {
    storeId?: string;
    transactionDate?: string;
    items?: { productName: string; quantity: number; unitPrice: number }[];
  };
  isPending: boolean;
  onSubmit: (data: CreateSpendingInput) => void;
  onCancel: () => void;
}

export function SpendingForm({ initialData, isPending, onSubmit, onCancel }: SpendingFormProps) {
  const { data: storesData } = useStores({ limit: 200 });
  const stores = storesData?.data ?? [];

  const [storeId, setStoreId] = useState(initialData?.storeId ?? '');
  const [transactionDate, setTransactionDate] = useState(
    initialData?.transactionDate ?? new Date().toISOString().split('T')[0],
  );
  const [items, setItems] = useState<
    { productName: string; quantity: number; unitPrice: number }[]
  >(initialData?.items ?? [{ productName: '', quantity: 1, unitPrice: 0 }]);

  const addItem = () => {
    setItems([...items, { productName: '', quantity: 1, unitPrice: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: string | number) => {
    setItems(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      storeId: storeId || undefined,
      transactionDate,
      items: items.map((item) => ({
        productName: item.productName || undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Date</Label>
          <Input
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>Store (optional)</Label>
          <Select
            value={storeId || 'none'}
            onValueChange={(v) => setStoreId(v === 'none' ? '' : (v ?? ''))}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select store">
                {storeId
                  ? (stores.find((s) => s.storeId === storeId)?.name ?? 'Select store')
                  : 'No store'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No store</SelectItem>
              {stores.map((s) => (
                <SelectItem key={s.storeId} value={s.storeId}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Items</Label>
          <Button type="button" variant="ghost" size="sm" onClick={addItem}>
            <Plus className="size-3.5 mr-1" />
            Add Item
          </Button>
        </div>

        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex items-end gap-2">
              <div className="flex-1">
                {index === 0 && <Label className="text-xs text-muted-foreground">Product</Label>}
                <Input
                  placeholder="Product name"
                  value={item.productName}
                  onChange={(e) => updateItem(index, 'productName', e.target.value)}
                />
              </div>
              <div className="w-20">
                {index === 0 && <Label className="text-xs text-muted-foreground">Qty</Label>}
                <Input
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={(e) => updateItem(index, 'quantity', Number(e.target.value))}
                />
              </div>
              <div className="w-28">
                {index === 0 && <Label className="text-xs text-muted-foreground">Price (RM)</Label>}
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unitPrice || ''}
                  onChange={(e) => updateItem(index, 'unitPrice', Number(e.target.value))}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                disabled={items.length <= 1}
                onClick={() => removeItem(index)}
              >
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t">
        <p className="text-sm font-medium">Total: RM{total.toFixed(2)}</p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" />
                Saving…
              </>
            ) : (
              'Save'
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
