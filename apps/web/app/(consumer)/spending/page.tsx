'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BarChart3, Plus, Trash2, Wallet } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { RecommendationCard } from '@/components/consumer/recommendation-card';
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
import { Skeleton } from '@/components/ui/skeleton';
import { SpendingForm } from '@/components/consumer/spending-form';
import {
  useCreateSpending,
  useDeleteSpending,
  useRecommendations,
  useSpending,
} from '@/hooks/use-spending';
import { formatNumber, formatPrice } from '@/lib/utils';

export default function SpendingPage() {
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading } = useSpending({ page, limit: 20 });
  const { data: recommendationsData } = useRecommendations();
  const createSpending = useCreateSpending();
  const deleteSpending = useDeleteSpending();

  const transactions = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);
  const recommendations = recommendationsData?.data ?? [];
  const pageSpend = transactions.reduce(
    (sum, transaction) => sum + Number(transaction.totalAmount),
    0,
  );
  const averageBasket = transactions.length > 0 ? pageSpend / transactions.length : 0;

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Spending tracker"
        title="See your shopping spend in context"
        description="The spending area now feels more analytical and intentional, with quick actions up top and the most recent transactions arranged in a cleaner review flow."
        actions={
          <>
            <Button variant="outline" size="lg" asChild>
              <Link href="/spending/analytics">
                <BarChart3 className="size-4" />
                Analytics
              </Link>
            </Button>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button size="lg">
                  <Plus className="size-4" />
                  Add transaction
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>New transaction</DialogTitle>
                </DialogHeader>
                <SpendingForm
                  isPending={createSpending.isPending}
                  onSubmit={(formData) =>
                    createSpending.mutate(formData, {
                      onSuccess: () => setCreateOpen(false),
                    })
                  }
                  onCancel={() => setCreateOpen(false)}
                />
              </DialogContent>
            </Dialog>
          </>
        }
        stats={[
          {
            label: 'Transactions',
            value: formatNumber(total),
            hint: 'All spending entries currently tracked in your account.',
            icon: Wallet,
            tone: 'primary',
          },
          {
            label: 'This page total',
            value: formatPrice(pageSpend),
            hint: 'Total value of the transactions visible below.',
            icon: BarChart3,
            tone: 'amber',
          },
          {
            label: 'Average basket',
            value: formatPrice(averageBasket),
            hint: 'Mean basket size across the currently visible transactions.',
            icon: Plus,
            tone: 'mint',
          },
        ]}
      >
        <div className="rounded-[1.5rem] border border-white/70 bg-white/72 p-4 text-sm leading-6 text-muted-foreground dark:border-white/10 dark:bg-white/6">
          Use this page as your recent ledger. For deeper trends, jump into analytics; for quick
          data entry, add transactions here and keep the historical list clean.
        </div>
      </ConsumerPageHeader>

      {recommendations.length > 0 ? (
        <ConsumerSection
          title="Recommendations"
          description="Suggestions generated from the spending data already in your account."
        >
          <div className="grid gap-3 xl:grid-cols-3">
            {recommendations.slice(0, 3).map((recommendation) => (
              <RecommendationCard
                key={`${recommendation.type}-${recommendation.title}`}
                recommendation={recommendation}
              />
            ))}
          </div>
        </ConsumerSection>
      ) : null}

      <ConsumerSection
        title="Recent transactions"
        description="A clearer, more visual transaction stream for quick review and cleanup."
      >
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-[1.5rem]" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <Wallet className="size-7 text-muted-foreground/70" />
            </div>
            <p className="mt-5 text-lg font-semibold">No transactions yet</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Start tracking your spending to unlock insights and recommendations.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((transaction) => (
              <Card
                key={transaction.spendingTransactionId}
                className="group rounded-[1.6rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6"
              >
                <CardContent className="py-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold">
                          {transaction.storeName ?? transaction.supermarketName ?? 'Unknown store'}
                        </p>
                        <Badge variant="outline" className="rounded-full text-[10px] uppercase">
                          {transaction.source}
                        </Badge>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-[1rem] bg-muted/45 px-3 py-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                            Date
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {new Date(transaction.transactionDate).toLocaleDateString('en-MY', {
                              weekday: 'short',
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </p>
                        </div>
                        <div className="rounded-[1rem] bg-muted/45 px-3 py-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                            Items
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {formatNumber(transaction.items.length)} item
                            {transaction.items.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 lg:flex-col lg:items-end">
                      <p className="text-2xl font-semibold tracking-tight text-primary">
                        {formatPrice(Number(transaction.totalAmount))}
                      </p>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon-sm" className="rounded-full">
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
                              onClick={() => deleteSpending.mutate(transaction.spendingTransactionId)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {totalPages > 1 ? (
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
            ) : null}
          </div>
        )}
      </ConsumerSection>
    </div>
  );
}
