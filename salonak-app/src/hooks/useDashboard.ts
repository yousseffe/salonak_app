import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '@/lib/ipc-api';

// Query keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  stats: () => [...dashboardKeys.all, 'stats'] as const,
};

// Hooks
export const useDashboardStats = () => {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: async () => {
      return await dashboardApi.getStats();
    },
    staleTime: 30000,
    refetchInterval: 60000, // Refetch every minute
  });
};
