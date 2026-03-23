import { QueryClient } from '@tanstack/react-query';
import { STALE_TIME_LIST } from './constants';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME_LIST,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
