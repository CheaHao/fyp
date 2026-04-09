import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type {
  PaginatedResponse,
  ApiResponse,
  OpendosmImport,
  OpendosmMapping,
  PaginatedParams,
} from '@/types';

// ── Imports ──

const importKeys = {
  all: ['imports'] as const,
  lists: () => [...importKeys.all, 'list'] as const,
  list: (params: PaginatedParams & { status?: string }) => [...importKeys.lists(), params] as const,
  detail: (id: string) => [...importKeys.all, 'detail', id] as const,
};

export function useImports(params: PaginatedParams & { status?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, status } = params;
  return useQuery({
    queryKey: importKeys.list({ page, limit, status }),
    queryFn: () => {
      const sp = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) sp.set('status', status);
      return apiClient.get<PaginatedResponse<OpendosmImport>>(`/imports?${sp}`);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useImport(id: string) {
  return useQuery({
    queryKey: importKeys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<OpendosmImport>>(`/imports/${id}`),
    enabled: !!id,
  });
}

export function useUploadLookupItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      apiClient.upload<ApiResponse<OpendosmImport>>('/imports/opendosm/lookup-item', file),
    onSuccess: () => qc.invalidateQueries({ queryKey: importKeys.lists() }),
  });
}

export function useUploadPricecatcher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, datasetVersion }: { file: File; datasetVersion?: string }) =>
      apiClient.upload<ApiResponse<OpendosmImport>>(
        '/imports/opendosm/pricecatcher',
        file,
        datasetVersion ? { datasetVersion } : undefined,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: importKeys.lists() }),
  });
}

export function useDeleteImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/imports/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: importKeys.lists() }),
  });
}

export function useTriggerPipeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient.post<{ message: string; jobId: string; filesQueued: number }>(
        '/imports/opendosm/run-pipeline',
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: importKeys.lists() }),
  });
}

// ── OpenDOSM Mappings ──

const mappingKeys = {
  all: ['opendosm-mappings'] as const,
  lists: () => [...mappingKeys.all, 'list'] as const,
  list: (params: PaginatedParams & { status?: string }) =>
    [...mappingKeys.lists(), params] as const,
};

export function useMappings(params: PaginatedParams & { status?: string } = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE, status = 'pending_review' } = params;
  return useQuery({
    queryKey: mappingKeys.list({ page, limit, status }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<OpendosmMapping>>(
        `/imports/opendosm/mappings?page=${page}&limit=${limit}&status=${status}`,
      ),
    staleTime: STALE_TIME_LIST,
  });
}

export function useUpdateMapping() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: string; adminNotes?: string } }) =>
      apiClient.patch<ApiResponse<OpendosmMapping>>(`/imports/opendosm/mappings/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: mappingKeys.lists() }),
  });
}
