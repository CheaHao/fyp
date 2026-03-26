'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Heart, Sparkles } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAidPrograms } from '@/hooks/use-aid';
import { formatNumber } from '@/lib/utils';

export default function AidProgramsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAidPrograms({ page, limit: 20 });

  const programs = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);
  const describedCount = programs.filter((program) => Boolean(program.description)).length;

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Aid guide"
        title="Make support programs easier to understand"
        description="The aid experience now opens with a stronger explanation of what’s available and makes it easier to move from program discovery into detailed, actionable recommendations."
        actions={
          <Button variant="outline" size="lg" asChild>
            <Link href="/search">Search eligible products</Link>
          </Button>
        }
        stats={[
          {
            label: 'Programs',
            value: formatNumber(total),
            hint: 'Available aid programs in the current catalogue.',
            icon: Heart,
            tone: 'primary',
          },
          {
            label: 'With descriptions',
            value: formatNumber(describedCount),
            hint: 'Programs that already include explanatory copy.',
            icon: Sparkles,
            tone: 'mint',
          },
        ]}
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[1.5rem] border border-pink-300/35 bg-[linear-gradient(135deg,rgba(244,114,182,0.12),rgba(251,191,36,0.1))] p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-pink-700 dark:text-pink-300">
              <Sparkles className="size-4" />
              SARA Smart Basket
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Open any program below to explore eligibility and AI-assisted basket suggestions that
              stretch a limited budget further.
            </p>
          </div>
          <div className="rounded-[1.5rem] border border-white/70 bg-white/72 p-4 text-sm leading-6 text-muted-foreground dark:border-white/10 dark:bg-white/6">
            Use this page as your program directory, then move into a specific program once you’re
            ready to evaluate budgets or eligible products.
          </div>
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title="Available programs"
        description="A cleaner card layout makes each program easier to scan before opening the detail view."
      >
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-[1.5rem]" />
            ))}
          </div>
        ) : programs.length === 0 ? (
          <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
              <Heart className="size-7 text-muted-foreground/70" />
            </div>
            <p className="mt-5 text-lg font-semibold">No programs available</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Check back later for aid program updates.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {programs.map((program) => (
              <Link key={program.aidProgramId} href={`/aid/${program.aidProgramId}`}>
                <Card className="rounded-[1.6rem] border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,255,255,0.6))] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-white/6">
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold">{program.name}</h3>
                          <Badge variant="secondary" className="rounded-full text-[10px] uppercase">
                            Active
                          </Badge>
                        </div>
                        {program.description ? (
                          <p className="text-sm leading-6 text-muted-foreground line-clamp-2">
                            {program.description}
                          </p>
                        ) : (
                          <p className="text-sm leading-6 text-muted-foreground">
                            Open this program to review coverage and recommendations.
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Since {new Date(program.createdAt).toLocaleDateString('en-MY')}
                        </p>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between pt-4">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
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
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        ) : null}
      </ConsumerSection>
    </div>
  );
}
