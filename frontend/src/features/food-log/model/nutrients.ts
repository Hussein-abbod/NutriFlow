import type { DayLogsDto, UserDto } from '@/types/api';
import { DEFAULT_DAILY_CALORIES } from './meals';

export type NutrientKey = 'calories' | 'protein' | 'carbs' | 'fat';
export type MacroKey = Exclude<NutrientKey, 'calories'>;

export interface NutrientSummary {
  key: NutrientKey;
  label: string;
  unit: 'kcal' | 'g';
  eaten: number;
  target: number;
}

export type NutritionSummary = Record<NutrientKey, NutrientSummary>;

export const MACRO_KEYS: readonly MacroKey[] = ['protein', 'carbs', 'fat'];

/**
 * Fallback split when the user has no macro targets yet (they are set at onboarding):
 * protein 20 %, carbs 55 %, fat 25 % of the calories, at 4 / 4 / 9 kcal per gram.
 */
const FALLBACK_KCAL_SHARE = { protein: 0.2, carbs: 0.55, fat: 0.25 } as const;
const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const;

function positive(value: number | null | undefined): number | null {
  return value != null && value > 0 ? value : null;
}

/** Eaten and target for calories and each macro on one day. */
export function summarizeNutrition(
  user: Pick<
    UserDto,
    'daily_calories_target' | 'daily_protein_target' | 'daily_carbs_target' | 'daily_fat_target'
  > | null,
  day: Pick<DayLogsDto, 'total_calories' | 'total_protein' | 'total_carbs' | 'total_fat'> | null,
): NutritionSummary {
  const calories = positive(user?.daily_calories_target) ?? DEFAULT_DAILY_CALORIES;
  const macroTarget = (key: MacroKey, stored: number | null | undefined) =>
    positive(stored) ?? Math.round((calories * FALLBACK_KCAL_SHARE[key]) / KCAL_PER_GRAM[key]);

  return {
    calories: {
      key: 'calories',
      label: 'Calories',
      unit: 'kcal',
      eaten: day?.total_calories ?? 0,
      target: calories,
    },
    protein: {
      key: 'protein',
      label: 'Protein',
      unit: 'g',
      eaten: day?.total_protein ?? 0,
      target: macroTarget('protein', user?.daily_protein_target),
    },
    carbs: {
      key: 'carbs',
      label: 'Carbs',
      unit: 'g',
      eaten: day?.total_carbs ?? 0,
      target: macroTarget('carbs', user?.daily_carbs_target),
    },
    fat: {
      key: 'fat',
      label: 'Fat',
      unit: 'g',
      eaten: day?.total_fat ?? 0,
      target: macroTarget('fat', user?.daily_fat_target),
    },
  };
}

/** Share of the target eaten, 0–1 (capped: a ring cannot go past full). */
export function progressOf({ eaten, target }: NutrientSummary): number {
  return target > 0 ? Math.min(1, Math.max(0, eaten / target)) : 0;
}

/** Whole percent of the target eaten (not capped, so 130 % shows as 130). */
export function percentOf({ eaten, target }: NutrientSummary): number {
  return target > 0 ? Math.round((eaten / target) * 100) : 0;
}
