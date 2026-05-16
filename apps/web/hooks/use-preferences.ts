import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { UserPreference } from '@/types';

export interface UpdatePreferencesInput {
  searchRadiusKm?: number;
  dietaryPreferences?: string[];
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
}

const keys = {
  all: ['preferences'] as const,
  me: () => [...keys.all, 'me'] as const,
};

export function usePreferences() {
  return useQuery({
    queryKey: keys.me(),
    queryFn: () => apiClient.get<UserPreference>('/preferences'),
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdatePreferencesInput) =>
      apiClient.patch<UserPreference>('/preferences', data),
    onSuccess: (data) => {
      queryClient.setQueryData(keys.me(), data);
    },
  });
}
