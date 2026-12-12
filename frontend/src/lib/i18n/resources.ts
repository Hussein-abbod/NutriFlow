import arAddFood from '@/locales/ar/addFood.json';
import arAuth from '@/locales/ar/auth.json';
import arCoach from '@/locales/ar/coach.json';
import arCommon from '@/locales/ar/common.json';
import arDashboard from '@/locales/ar/dashboard.json';
import arFoodLog from '@/locales/ar/foodLog.json';
import arOnboarding from '@/locales/ar/onboarding.json';
import arProfile from '@/locales/ar/profile.json';
import enAddFood from '@/locales/en/addFood.json';
import enAuth from '@/locales/en/auth.json';
import enCoach from '@/locales/en/coach.json';
import enCommon from '@/locales/en/common.json';
import enDashboard from '@/locales/en/dashboard.json';
import enFoodLog from '@/locales/en/foodLog.json';
import enOnboarding from '@/locales/en/onboarding.json';
import enProfile from '@/locales/en/profile.json';

/** English is the source of truth: its keys type `t()` (see src/types/i18next.d.ts). */
export const en = {
  common: enCommon,
  auth: enAuth,
  onboarding: enOnboarding,
  dashboard: enDashboard,
  foodLog: enFoodLog,
  addFood: enAddFood,
  coach: enCoach,
  profile: enProfile,
} as const;

export const ar = {
  common: arCommon,
  auth: arAuth,
  onboarding: arOnboarding,
  dashboard: arDashboard,
  foodLog: arFoodLog,
  addFood: arAddFood,
  coach: arCoach,
  profile: arProfile,
};

export type Namespace = keyof typeof en;
/** `common` first: it is the default namespace, so its keys need no `common:` prefix. */
export const NAMESPACES = [
  'common',
  'auth',
  'onboarding',
  'dashboard',
  'foodLog',
  'addFood',
  'coach',
  'profile',
] as const satisfies readonly Namespace[];
