import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST } from '@/lib/constants';
import type { PaginatedResponse, ApiResponse, Notification, PaginatedParams } from '@/types';

const keys = {
  all: ['notifications'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  unreadCount: () => [...keys.all, 'unread-count'] as const,
};

function unwrap<T>(value: T | ApiResponse<T>): T {
  if (value && typeof value === 'object' && 'data' in value && 'meta' in value) {
    return (value as ApiResponse<T>).data;
  }
  return value as T;
}

export function useNotifications(params: PaginatedParams = {}) {
  return useQuery({
    queryKey: keys.list(params),
    queryFn: async () => {
      const res = await apiClient.get<PaginatedResponse<Notification>>('/notifications', {
        params: { page: params.page ?? 1, limit: params.limit ?? 20 },
      });
      return unwrap(res);
    },
    staleTime: STALE_TIME_LIST,
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: keys.unreadCount(),
    queryFn: async () => {
      const res = await apiClient.get<{ unreadCount: number }>('/notifications/unread-count');
      return unwrap(res);
    },
    staleTime: STALE_TIME_LIST,
    refetchInterval: 30_000, // Poll every 30s for badge updates
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      return apiClient.patch<Notification>(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount() });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      return apiClient.patch<{ markedCount: number }>('/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount() });
    },
  });
}
