import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, STALE_TIME_DETAIL, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  AidProgram,
  AidProductEligibility,
  AidSupermarketEligibility,
  PaginatedParams,
  SaraBasketFilters,
  SaraBasketResponse,
} from '@/types';

const keys = {
  all: ['aid'] as const,
  programs: () => [...keys.all, 'programs'] as const,
  programList: (params: PaginatedParams) => [...keys.programs(), 'list', params] as const,
  programDetail: (id: string) => [...keys.programs(), 'detail', id] as const,
  products: (programId: string, params: PaginatedParams) =>
    [...keys.all, 'products', programId, params] as const,
  supermarkets: (programId: string) => [...keys.all, 'supermarkets', programId] as const,
  eligibleCategories: (programId: string) =>
    [...keys.all, 'eligible-categories', programId] as const,
  recommendations: (programId: string) =>
    [...keys.all, 'recommendations', programId] as const,
};

export interface EligibleCategory {
  categoryId: string;
  categoryName: string;
  productCount: number;
}

export function useAidPrograms(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.programList({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AidProgram>>(`/aid/programs?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useAidProgram(id: string) {
  return useQuery({
    queryKey: keys.programDetail(id),
    queryFn: () => apiClient.get<AidProgram>(`/aid/programs/${id}`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!id,
  });
}

export function useAidEligibleProducts(programId: string, params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.products(programId, { page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AidProductEligibility>>(
        `/aid/programs/${programId}/products?page=${page}&limit=${limit}`,
      ),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!programId,
  });
}

export function useAidEligibleSupermarkets(programId: string) {
  return useQuery({
    queryKey: keys.supermarkets(programId),
    queryFn: () =>
      apiClient.get<AidSupermarketEligibility[]>(`/aid/programs/${programId}/supermarkets`),
    staleTime: STALE_TIME_DETAIL,
    enabled: !!programId,
  });
}

export function useAidEligibleCategories(programId: string) {
  return useQuery({
    queryKey: keys.eligibleCategories(programId),
    queryFn: () =>
      apiClient.get<EligibleCategory[]>(`/aid/programs/${programId}/eligible-categories`),
    staleTime: STALE_TIME_LIST,
    enabled: !!programId,
  });
}

export function useSaraRecommendations(programId: string) {
  return useMutation({
    mutationFn: (filters: SaraBasketFilters) =>
      apiClient.post<SaraBasketResponse>(
        `/aid/programs/${programId}/product-recommendations`,
        filters,
      ),
  });
}
