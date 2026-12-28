import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 min fresh cache across page switches
      gcTime: 10 * 60 * 1000, // 10 min memory retention
      networkMode: 'offlineFirst',
      refetchOnWindowFocus: false,
      retry: 1,
    },
    mutations: {
      networkMode: 'offlineFirst',
      retry: 0,
    },
  },
});

export const QUERY_KEYS = {
  transactions: ['transactions'],
  habits: ['habits'],
  tasks: ['tasks'],
  goals: ['goals'],
  routines: (date) => (date ? ['routines', date] : ['routines']),
  leads: ['leads'],
  healthHistory: ['health', 'history'],
  assets: ['assets'],
  ipos: ['ipos'],
  recurring: ['recurring'],
  notes: ['notes'],
};
