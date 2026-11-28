import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { prefetchCoachHistory } from '@/features/coach';
import { prefetchDashboard } from '@/features/dashboard';

/**
 * Warms every tab once the shell is shown: the dashboard and coach data are fetched in the
 * background (profile reads the already loaded user), and the add-food screens' code is
 * downloaded, so switching tabs or tapping "add food" shows content at once.
 */
export function usePrefetchTabs() {
  const queryClient = useQueryClient();
  useEffect(() => {
    void prefetchDashboard(queryClient);
    void prefetchCoachHistory(queryClient);
    void import('@/features/food-log/addFoodScreens');
  }, [queryClient]);
}
