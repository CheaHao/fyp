'use client';

import { format } from 'date-fns';
import { Receipt, Store, Tag, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useSpending } from '@/hooks/use-spending';
import { formatPrice } from '@/lib/utils';

interface DrilldownFilter {
  type: 'category' | 'store';
  id: string | null;
  label: string;
  totalAmount: number;
  percentage: number;
  startDate?: string;
  endDate?: string;
}

interface SpendingDrilldownSheetProps {
  filter: DrilldownFilter | null;
  onClose: () => void;
}

export function SpendingDrilldownSheet({ filter, onClose }: SpendingDrilldownSheetProps) {
  const query = useSpending(
    filter
      ? {
          limit: 50,
          startDate: filter.startDate,
          endDate: filter.endDate,
          ...(filter.type === 'category' ? { categoryId: filter.id ?? undefined } : {}),
          ...(filter.type === 'store' ? { storeId: filter.id ?? undefined } : {}),
        }
      : {},
  );

  const transactions = query.data?.data ?? [];
  const Icon = filter?.type === 'category' ? Tag : Store;

  return (
    <Dialog open={!!filter} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-2xl" showCloseButton={false}>
        {/* Header */}
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100">
              <Icon className="size-4 text-slate-600" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-base font-semibold text-slate-900">
                {filter?.label ?? ''}
              </DialogTitle>
              <DialogDescription className="text-[12px] text-slate-500">
                {filter
                  ? `${formatPrice(filter.totalAmount)} · ${filter.percentage.toFixed(1)}% of total`
                  : ''}
              </DialogDescription>
            </div>
            <button
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        </DialogHeader>

        {/* Scrollable content */}
        <div className="-mx-4 overflow-y-auto px-4 pb-2" style={{ maxHeight: 'calc(85vh - 7rem)' }}>
          {query.isLoading ? (
            <div className="space-y-4 pt-2">
              {[1, 2, 3].map((k) => (
                <Skeleton key={k} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <p className="text-sm text-slate-400">No transactions found</p>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {transactions.map((txn) => (
                <div
                  key={txn.spendingTransactionId}
                  className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
                >
                  {/* Transaction header */}
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Receipt className="size-3.5 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-slate-900">
                          {format(new Date(txn.occurredAt), 'd MMM yyyy')}
                        </p>
                        <p className="text-[11px] text-slate-400">{txn.source}</p>
                      </div>
                    </div>
                    <span className="text-[13px] font-bold tabular-nums text-slate-900">
                      {formatPrice(txn.totalAmount)}
                    </span>
                  </div>

                  {/* Items */}
                  {txn.items.length > 0 && (
                    <div className="divide-y divide-slate-50 px-4">
                      {txn.items.map((item) => (
                        <div
                          key={item.spendingItemId}
                          className="flex items-center justify-between py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12px] text-slate-700">
                              {item.product?.name ?? 'Unknown product'}
                            </p>
                            <p className="text-[11px] tabular-nums text-slate-400">
                              {item.quantity} × {formatPrice(item.unitPrice)}
                            </p>
                          </div>
                          <span className="ml-3 text-[12px] font-medium tabular-nums text-slate-600">
                            {formatPrice(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type { DrilldownFilter };
