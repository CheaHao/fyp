import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_DETAIL } from '@/lib/constants';
import type { RecommendationsResponse } from '@/types';

const keys = {
  all: ['spending', 'recommendations'] as const,
};

export function useRecommendations() {
  return useQuery({
    queryKey: keys.all,
    queryFn: () =>
      apiClient
        .get<{
          data: RecommendationsResponse['recommendations'];
          generatedAt: string;
        }>('/spending/recommendations')
        .then((res) => ({ recommendations: res.data, generatedAt: res.generatedAt })),
    staleTime: STALE_TIME_DETAIL,
  });
}
