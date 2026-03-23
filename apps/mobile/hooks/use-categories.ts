import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST } from '@/lib/constants';
import type { PaginatedResponse, Category } from '@/types';

const keys = {
  all: ['categories'] as const,
  list: () => [...keys.all, 'list'] as const,
};

export function useCategories() {
  return useQuery({
    queryKey: keys.list(),
    queryFn: () => apiClient.get<PaginatedResponse<Category>>('/categories?limit=100'),
    staleTime: STALE_TIME_LIST * 4, // categories change rarely
  });
}
