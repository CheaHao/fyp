import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, Notification, PaginatedParams } from '@/types';

const keys = {
  all: ['notifications'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  unreadCount: () => [...keys.all, 'unread-count'] as const,
};

export function useNotifications(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Notification>>(
        `/notifications?page=${page}&limit=${limit}`,
      ),
    staleTime: STALE_TIME_LIST,
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: keys.unreadCount(),
    queryFn: () => apiClient.get<{ unreadCount: number }>('/notifications/unread-count'),
    staleTime: STALE_TIME_LIST,
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.patch<Notification>(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount() });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.patch<{ markedCount: number }>('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.lists() });
      queryClient.invalidateQueries({ queryKey: keys.unreadCount() });
    },
  });
}
