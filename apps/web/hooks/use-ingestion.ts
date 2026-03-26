import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { IngestionAdapter } from '@/types';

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
      apiClient.post<{ message: string; jobId: string }>(
        '/ingestion/trigger',
        supermarketId ? { supermarketId } : {},
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['queues'] });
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
      apiClient.post<{ message: string; summaries: unknown[] }>(
        '/ingestion/seed',
        supermarketId ? { supermarketId } : {},
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}
