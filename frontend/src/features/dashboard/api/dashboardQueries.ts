import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { dashboardApi } from './dashboardApi';
import { dashboardKeys } from './queryKeys';

/** The three queries the dashboard tab renders from, shared by the tab and the prefetch. */
export const dashboardQueries = {
  today: () =>
    queryOptions({
      queryKey: dashboardKeys.today(),
      queryFn: ({ signal }) => dashboardApi.today(signal),
    }),
  weekly: () =>
    queryOptions({
      queryKey: dashboardKeys.weekly(),
      queryFn: ({ signal }) => dashboardApi.weekly(signal),
    }),
  goalProgress: () =>
    queryOptions({
      queryKey: dashboardKeys.goalProgress(),
      queryFn: ({ signal }) => dashboardApi.goalProgress(signal),
    }),
};

/** Loads the dashboard in the background so the tab opens with its data already there. */
export async function prefetchDashboard(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery(dashboardQueries.today()),
    queryClient.prefetchQuery(dashboardQueries.weekly()),
    queryClient.prefetchQuery(dashboardQueries.goalProgress()),
  ]);
}
