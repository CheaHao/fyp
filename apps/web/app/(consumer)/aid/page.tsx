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
        title="Browse aid programs"
        description="Open a program to review coverage, eligibility, and recommended products."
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
      />

      <ConsumerSection
        title="Available programs"
        description="Available programs in the current catalogue."
      >
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : programs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-muted">
              <Heart className="size-7 text-muted-foreground" />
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
                <Card className="rounded-2xl border border-border bg-background shadow-sm transition-all hover:border-primary/25 hover:shadow-md">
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
                          <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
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
