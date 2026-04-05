import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { IngestionAdapter } from '@/types';

export type IngestionResult =
  | { message: string; jobId: string; requestId?: undefined }
  | { message: string; requestId: string; jobId?: undefined };

const keys = {
  adapters: ['ingestion', 'adapters'] as const,
};

export function useIngestionAdapters() {
  return useQuery({
    queryKey: keys.adapters,
    queryFn: () => apiClient.get<{ adapters: IngestionAdapter[] }>('/ingestion/adapters'),
  });
}

export function useTriggerIngestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (supermarketId?: string) =>
      apiClient.post<IngestionResult>('/ingestion/trigger', supermarketId ? { supermarketId } : {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['queues'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}

export function useStopIngestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<{ message: string; jobIds: string[] }>('/ingestion/stop'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['queues'] });
    },
  });
}

export function useTriggerSeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (supermarketId?: string) =>
      apiClient.post<IngestionResult>('/ingestion/seed', supermarketId ? { supermarketId } : {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
    },
  });
}
