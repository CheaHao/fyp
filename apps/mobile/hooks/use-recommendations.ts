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
    queryFn: () => apiClient.get<RecommendationsResponse>('/spending/recommendations'),
    staleTime: STALE_TIME_DETAIL,
  });
}
