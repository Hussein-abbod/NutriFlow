import type { IconName } from '@/components/Icon/icons';
import { i18n } from '@/lib/i18n';
import type { MealType } from '@/types/api';

export interface MealConfig {
  type: MealType;
  /** Translation key of the meal's name; components translate it with `t(labelKey)`. */
  labelKey: `common:meals.${MealType}`;
  /** The name in the current language, read when it is used. */
  readonly label: string;
  icon: IconName;
  /** Share of the daily calorie target (food_log_tab.dart `_meals[].pct`). */
  share: number;
}

function meal(type: MealType, icon: IconName, share: number): MealConfig {
  return {
    type,
    labelKey: `common:meals.${type}`,
    get label() {
      return mealLabel(type);
    },
    icon,
    share,
  };
}

export const MEALS: readonly MealConfig[] = [
  meal('breakfast', 'wbSunny', 0.25),
  meal('lunch', 'restaurant', 0.35),
  meal('snack', 'cookie', 0.1),
  meal('dinner', 'nightlight', 0.3),
];

export const MEAL_TYPES = MEALS.map((option) => option.type) as [MealType, ...MealType[]];

/** The meal's name in the current language (for code outside React, called when needed). */
export function mealLabel(type: MealType): string {
  return i18n.t(`common:meals.${type}`);
}

/** Fallback used by the Flutter app when the user has no calculated target. */
export const DEFAULT_DAILY_CALORIES = 2000;
