import type { FoodLogDto } from '@/types/api';

export interface MealTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Calories and macros of every log of one meal, added up. */
export function mealTotals(logs: readonly FoodLogDto[]): MealTotals {
  return logs.reduce<MealTotals>(
    (sum, log) => ({
      calories: sum.calories + (log.total_calories ?? 0),
      protein: sum.protein + (log.total_protein ?? 0),
      carbs: sum.carbs + (log.total_carbs ?? 0),
      fat: sum.fat + (log.total_fat ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Grams for a table cell: one decimal below 10 g ("0.7", "9.5"), whole above ("56"). */
export function formatGrams(grams: number | null): string {
  if (grams === null || !Number.isFinite(grams)) return '–';
  return grams < 10 ? String(Math.round(grams * 10) / 10) : String(Math.round(grams));
}
