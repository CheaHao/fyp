import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  AidProgram,
  AidProductEligibility,
  AidSupermarketEligibility,
  CreateAidProgramInput,
  UpdateAidProgramInput,
  PaginatedParams,
  SaraBasketFilters,
  SaraBasketResponse,
} from '@/types';

const keys = {
  all: ['aid-programs'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
  products: (id: string) => [...keys.all, 'v2', id, 'products'] as const,
  supermarkets: (id: string) => [...keys.all, id, 'supermarkets'] as const,
  eligibleCategories: (id: string) => [...keys.all, id, 'eligible-categories'] as const,
};

export function useAidPrograms(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<AidProgram>>(`/aid/programs?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useAidProgram(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<AidProgram>(`/aid/programs/${id}`),
    enabled: !!id,
  });
}

export function useCreateAidProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAidProgramInput) =>
      apiClient.post<ApiResponse<AidProgram>>('/aid/programs', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useUpdateAidProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAidProgramInput }) =>
      apiClient.patch<ApiResponse<AidProgram>>(`/aid/programs/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.lists() });
      qc.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}

export function useDeleteAidProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/aid/programs/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

// ── Product Eligibility ──

type EligibilityResult<T> = T | { message: string; requestId: string };

export function useAidProductEligibility(programId: string) {
  return useQuery({
    queryKey: keys.products(programId),
    queryFn: () => apiClient.get<AidProductEligibility[]>(`/aid/programs/${programId}/products`),
    enabled: !!programId,
  });
}

export function useCreateAidProductEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      productId: string;
      eligible?: boolean;
      effectiveFrom?: string;
      effectiveTo?: string;
      source?: string;
    }) =>
      apiClient.post<EligibilityResult<ApiResponse<AidProductEligibility>>>(
        `/aid/programs/${programId}/products`,
        data,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.products(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useUpdateAidProductEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      eligibilityId,
      data,
    }: {
      eligibilityId: string;
      data: { eligible?: boolean; effectiveFrom?: string; effectiveTo?: string; source?: string };
    }) =>
      apiClient.patch<EligibilityResult<ApiResponse<AidProductEligibility>>>(
        `/aid/programs/${programId}/products/${eligibilityId}`,
        data,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.products(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useDeleteAidProductEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eligibilityId: string) =>
      apiClient.delete<EligibilityResult<void>>(
        `/aid/programs/${programId}/products/${eligibilityId}`,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.products(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

// ── Supermarket Eligibility ──

export function useAidSupermarketEligibility(programId: string) {
  return useQuery({
    queryKey: keys.supermarkets(programId),
    queryFn: () =>
      apiClient.get<AidSupermarketEligibility[]>(`/aid/programs/${programId}/supermarkets`),
    enabled: !!programId,
  });
}

// Consumer compatibility alias.
export function useAidEligibleSupermarkets(programId: string) {
  return useAidSupermarketEligibility(programId);
}

export function useCreateAidSupermarketEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      supermarketId: string;
      eligible?: boolean;
      effectiveFrom?: string;
      effectiveTo?: string;
      source?: string;
    }) =>
      apiClient.post<EligibilityResult<ApiResponse<AidSupermarketEligibility>>>(
        `/aid/programs/${programId}/supermarkets`,
        data,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.supermarkets(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useUpdateAidSupermarketEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      eligibilityId,
      data,
    }: {
      eligibilityId: string;
      data: { eligible?: boolean; effectiveFrom?: string; effectiveTo?: string; source?: string };
    }) =>
      apiClient.patch<EligibilityResult<ApiResponse<AidSupermarketEligibility>>>(
        `/aid/programs/${programId}/supermarkets/${eligibilityId}`,
        data,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.supermarkets(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useDeleteAidSupermarketEligibility(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eligibilityId: string) =>
      apiClient.delete<EligibilityResult<void>>(
        `/aid/programs/${programId}/supermarkets/${eligibilityId}`,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.supermarkets(programId) });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

// ── SARA Basket Recommendations ──

export interface EligibleCategory {
  categoryId: string;
  categoryName: string;
  productCount: number;
}

export function useAidEligibleCategories(programId: string) {
  return useQuery({
    queryKey: keys.eligibleCategories(programId),
    queryFn: () =>
      apiClient.get<EligibleCategory[]>(`/aid/programs/${programId}/eligible-categories`),
    enabled: !!programId,
    staleTime: STALE_TIME_LIST,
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

// ── SARA Sync ──

export function useSyncSara(programId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient.post<{
        total: number;
        eligible: number;
        ineligible: number;
        errors: number;
        duration: number;
      }>(`/aid/programs/${programId}/sync/sara`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.products(programId) });
      qc.invalidateQueries({ queryKey: keys.supermarkets(programId) });
    },
  });
}
