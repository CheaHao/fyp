'use client';

import { Lightbulb } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Recommendation } from '@/types';

interface RecommendationCardProps {
  recommendation: Recommendation;
}

export function RecommendationCard({ recommendation }: RecommendationCardProps) {
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="pt-4 pb-4">
        <div className="flex gap-3">
          <div className="flex items-center justify-center size-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 shrink-0">
            <Lightbulb className="size-4 text-amber-600" />
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-medium">{recommendation.title}</h4>
              <Badge variant="outline" className="text-[10px]">
                {recommendation.type}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{recommendation.description}</p>
            {recommendation.impact !== null && (
              <p className="text-xs font-medium text-green-600">
                Potential saving: RM{recommendation.impact.toFixed(2)}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
