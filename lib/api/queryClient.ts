import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
    mutations: {
      // Never auto-retry a mutation — a retried chat message or billing call
      // would double-charge credits/money. See docs/api.md status-code table.
      retry: false,
    },
  },
});
