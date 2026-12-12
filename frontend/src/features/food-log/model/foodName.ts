import type { Language } from '@/lib/i18n';

/**
 * A food's names. `foodName` is the catalog name in English (what is searched and saved);
 * `foodNameAr` is its Arabic translation from the server, when it has one.
 */
export interface NamedFood {
  foodName: string;
  foodNameAr?: string | null;
}

/** The name to show: the Arabic one in Arabic when there is one, else the English one. */
export function displayFoodName(food: NamedFood, language: Language): string {
  return language === 'ar' && food.foodNameAr ? food.foodNameAr : food.foodName;
}

/** The names of an API item (`food_name` / `food_name_ar`). */
export const namesOf = (item: { food_name: string; food_name_ar?: string | null }): NamedFood => ({
  foodName: item.food_name,
  foodNameAr: item.food_name_ar ?? null,
});
