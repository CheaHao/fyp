'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Wallet, BarChart3, Trash2, Loader2 } from 'lucide-react';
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
import { useSpending, useCreateSpending, useDeleteSpending } from '@/hooks/use-spending';
import { SpendingForm } from '@/components/consumer/spending-form';

export default function SpendingPage() {
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading } = useSpending({ page, limit: 20 });
  const createSpending = useCreateSpending();
  const deleteSpending = useDeleteSpending();

  const transactions = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Spending Tracker</h1>
          <p className="text-muted-foreground text-sm md:text-base mt-1">
            Track and manage your expenses
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/spending/analytics">
            <Button variant="outline" size="sm">
              <BarChart3 className="size-4 mr-1.5" />
              Analytics
            </Button>
          </Link>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="size-4 mr-1.5" />
                Add Transaction
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-xl">
              <DialogHeader>
                <DialogTitle>New Transaction</DialogTitle>
              </DialogHeader>
              <SpendingForm
                isPending={createSpending.isPending}
                onSubmit={(data) =>
                  createSpending.mutate(data, {
                    onSuccess: () => setCreateOpen(false),
                  })
                }
                onCancel={() => setCreateOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
            <Wallet className="size-7 text-muted-foreground/60" />
          </div>
          <p className="mt-4 font-medium text-foreground">No transactions yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Start tracking your spending to see insights.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {transactions.map((tx) => (
            <Card
              key={tx.spendingTransactionId}
              className="group relative rounded-2xl shadow-sm hover:shadow-md transition-all"
            >
              <CardContent className="py-4 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">
                      {tx.storeName ?? tx.supermarketName ?? 'Unknown store'}
                    </p>
                    <Badge variant="outline" className="text-[10px]">
                      {tx.source}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(tx.transactionDate).toLocaleDateString('en-MY', {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                    {' · '}
                    {tx.items.length} {tx.items.length === 1 ? 'item' : 'items'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-lg font-bold text-primary">
                    RM{Number(tx.totalAmount).toFixed(2)}
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete transaction?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently remove this transaction from your records.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteSpending.mutate(tx.spendingTransactionId)}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
