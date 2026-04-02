'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCreateAlertRule, useUpdateAlertRule } from '@/hooks/use-alerts';
import { useProduct } from '@/hooks/use-products';
import { cn } from '@/lib/utils';
import type { AlertRule } from '@/types';

const DIRECTIONS = [
  { value: 'below', label: 'Price drops below threshold' },
  { value: 'above', label: 'Price rises above threshold' },
] as const;

type AlertDirection = (typeof DIRECTIONS)[number]['value'];

type FormErrors = {
  productId?: string;
  targetPrice?: string;
};

export function normalizeAlertDirection(direction?: string | null): AlertDirection {
  return direction?.toLowerCase() === 'above' ? 'above' : 'below';
}

type PriceAlertDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId?: string;
  editingRule?: AlertRule | null;
  onSaved?: () => void;
};

export function PriceAlertDialog({
  open,
  onOpenChange,
  productId,
  editingRule,
  onSaved,
}: PriceAlertDialogProps) {
  const createAlert = useCreateAlertRule();
  const updateAlert = useUpdateAlertRule();
  const isEditing = !!editingRule;
  const resolvedProductId = editingRule?.productId ?? productId ?? '';
  const { data: product } = useProduct(resolvedProductId);
  const [manualProductId, setManualProductId] = useState(editingRule?.productId ?? productId ?? '');
  const [direction, setDirection] = useState<AlertDirection>(
    normalizeAlertDirection(editingRule?.direction),
  );
  const [targetPrice, setTargetPrice] = useState(editingRule ? String(editingRule.targetPrice) : '');
  const [errors, setErrors] = useState<FormErrors>({});

  const isSubmitting = createAlert.isPending || updateAlert.isPending;

  async function handleSubmit() {
    const nextErrors: FormErrors = {};
    const normalizedProductId = (resolvedProductId || manualProductId).trim();
    const parsedTargetPrice = Number.parseFloat(targetPrice);

    if (!normalizedProductId) {
      nextErrors.productId = 'Product ID is required';
    }

    if (!Number.isFinite(parsedTargetPrice) || parsedTargetPrice <= 0) {
      nextErrors.targetPrice = 'Must be a positive number';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      if (editingRule) {
        await updateAlert.mutateAsync({
          id: editingRule.alertRuleId,
          data: {
            direction,
            targetPrice: parsedTargetPrice,
          },
        });
        toast.success('Price alert updated');
      } else {
        await createAlert.mutateAsync({
          productId: normalizedProductId,
          direction,
          targetPrice: parsedTargetPrice,
        });
        toast.success('Price alert created');
      }

      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : `Failed to ${editingRule ? 'update' : 'create'} alert`;
      toast.error(message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Price Alert' : 'Create Price Alert'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {resolvedProductId ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Product</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {product?.name ?? editingRule?.productName ?? resolvedProductId}
              </p>
            </div>
          ) : (
            <div>
              <label
                htmlFor="price-alert-product-id"
                className="mb-1.5 block text-sm font-medium text-slate-800"
              >
                Product ID
              </label>
              <Input
                id="price-alert-product-id"
                value={manualProductId}
                onChange={(event) => setManualProductId(event.target.value)}
                placeholder="Enter product ID"
                aria-invalid={errors.productId ? 'true' : 'false'}
              />
              {errors.productId && (
                <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.productId}</p>
              )}
            </div>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-800">Alert Direction</legend>
            <div className="space-y-2">
              {DIRECTIONS.map((option) => {
                const isSelected = direction === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDirection(option.value)}
                    className={cn(
                      'w-full rounded-xl border px-3 py-2 text-left text-sm transition-colors',
                      isSelected
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="price-alert-target-price"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              Target Price (RM)
            </label>
            <Input
              id="price-alert-target-price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={targetPrice}
              onChange={(event) => setTargetPrice(event.target.value)}
              aria-invalid={errors.targetPrice ? 'true' : 'false'}
            />
            {errors.targetPrice && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.targetPrice}</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Alert'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
