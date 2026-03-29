import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { STALE_TIME_LIST, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { PaginatedResponse, ApiResponse, User, PaginatedParams } from '@/types';

const keys = {
  all: ['users'] as const,
  lists: () => [...keys.all, 'list'] as const,
  list: (params: PaginatedParams) => [...keys.lists(), params] as const,
  detail: (id: string) => [...keys.all, 'detail', id] as const,
};

export function useUsers(params: PaginatedParams = {}) {
  const { page = 1, limit = DEFAULT_PAGE_SIZE } = params;
  return useQuery({
    queryKey: keys.list({ page, limit }),
    queryFn: () => apiClient.get<PaginatedResponse<User>>(`/users?page=${page}&limit=${limit}`),
    staleTime: STALE_TIME_LIST,
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => apiClient.get<ApiResponse<User>>(`/users/${id}`),
    enabled: !!id,
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { email?: string; password?: string; role?: string };
    }) => apiClient.patch<ApiResponse<User>>(`/users/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { email: string; password: string; role: string }) =>
      apiClient.post<ApiResponse<User>>('/users', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.lists() }),
  });
}
