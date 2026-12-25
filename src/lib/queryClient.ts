import { QueryClient } from '@tanstack/react-query';

/**
 * Shared query client so session teardown can wipe every cached query
 * (including persisted travel data) the moment a user signs out.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
