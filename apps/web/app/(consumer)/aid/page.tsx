'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Heart, Sparkles, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAidPrograms } from '@/hooks/use-aid';

export default function AidProgramsPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAidPrograms({ page, limit: 20 });

  const programs = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Aid Programs</h1>
        <p className="text-muted-foreground text-sm md:text-base mt-1">
          Browse aid programs and get smart recommendations
        </p>
      </div>

      {/* SARA highlight */}
      <Card className="border-pink-300/50 bg-linear-to-br from-pink-50 to-pink-100/30 dark:from-pink-950/20 dark:to-pink-900/10 rounded-2xl shadow-sm">
        <CardContent className="pt-5 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center size-11 rounded-xl bg-pink-100 dark:bg-pink-900/40 shrink-0">
              <Sparkles className="size-5 text-pink-600 dark:text-pink-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-pink-700 dark:text-pink-400">SARA Smart Basket</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                AI-powered product recommendations that maximize your aid budget. Select a program
                below to get personalized suggestions.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : programs.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex items-center justify-center size-16 rounded-full bg-muted mx-auto">
            <Heart className="size-7 text-muted-foreground/60" />
          </div>
          <p className="mt-4 font-medium text-foreground">No programs available</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Check back later for aid program updates.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {programs.map((program) => (
            <Link key={program.aidProgramId} href={`/aid/${program.aidProgramId}`}>
              <Card className="hover:border-primary/40 hover:shadow-md transition-all cursor-pointer rounded-2xl shadow-sm">
                <CardContent className="py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium truncate">{program.name}</h3>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        Active
                      </Badge>
                    </div>
                    {program.description && (
                      <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                        {program.description}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      Since {new Date(program.createdAt).toLocaleDateString('en-MY')}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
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
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
