import { Navigate, type RouteObject } from 'react-router';
import { LoginPage, paths, RegisterPage } from '@/features/auth';
import { CoachPage } from '@/features/coach';
import { DashboardPage } from '@/features/dashboard';
import { FoodLogPage, foodLogPaths } from '@/features/food-log';
import { ProfilePage } from '@/features/profile';
import { AppShell } from '../layout/AppShell';
import { RouteErrorScreen } from '../layout/RouteErrorScreen';
import { RootLayout } from './RootLayout';
import { RootRedirect } from './RootRedirect';
import { RouteGate } from './RouteGate';
import { DEFAULT_TAB_PATH, tabPaths } from './tabs';

const addFoodScreens = () => import('@/features/food-log/addFoodScreens');

export interface AppRouteOptions {
  splashMinDurationMs?: number;
}

export function createAppRoutes({ splashMinDurationMs }: AppRouteOptions = {}): RouteObject[] {
  return [
    {
      element: <RootLayout splashMinDurationMs={splashMinDurationMs} />,
      errorElement: <RouteErrorScreen />,
      children: [
        { index: true, element: <RootRedirect /> },
        {
          element: <RouteGate audience="guest" />,
          children: [
            { path: paths.login, element: <LoginPage /> },
            { path: paths.register, element: <RegisterPage /> },
          ],
        },
        {
          element: <RouteGate audience="onboarding" />,
          children: [
            {
              path: paths.onboarding,
              lazy: async () => ({
                Component: (await import('@/features/onboarding')).OnboardingPage,
              }),
            },
          ],
        },
        {
          element: <RouteGate audience="app" />,
          children: [
            { path: paths.home, element: <Navigate to={DEFAULT_TAB_PATH} replace /> },
            {
              element: <AppShell />,
              children: [
                // The tabs are bundled with the app (not lazy) so switching tabs never waits.
                { path: tabPaths.foodLog, element: <FoodLogPage /> },
                { path: tabPaths.dashboard, element: <DashboardPage /> },
                { path: tabPaths.coach, element: <CoachPage /> },
                { path: tabPaths.profile, element: <ProfilePage /> },
              ],
            },
            // Screens Flutter pushes over the tabs (full screen, no bottom nav): lazy, and
            // preloaded by the shell (usePrefetchTabs) so they also open at once.
            {
              path: foodLogPaths.search,
              lazy: async () => ({ Component: (await addFoodScreens()).TextSearchPage }),
            },
            {
              path: foodLogPaths.barcode,
              lazy: async () => ({ Component: (await addFoodScreens()).BarcodeScanPage }),
            },
            {
              path: foodLogPaths.photo,
              lazy: async () => ({ Component: (await addFoodScreens()).PhotoLogPage }),
            },
            {
              path: foodLogPaths.confirm,
              lazy: async () => ({ Component: (await addFoodScreens()).FoodConfirmPage }),
            },
          ],
        },
        { path: '*', element: <Navigate to={paths.root} replace /> },
      ],
    },
  ];
}
