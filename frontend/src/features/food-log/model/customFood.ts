import type { CustomFoodDto } from '@/types/api';
import type { FoodItem } from './foodItem';

/** The unit a custom food is logged in by default: one of the servings the user described. */
export const SERVING_UNIT = 'serving';

/**
 * One of the user's own foods as a food to log: 1 serving, with the serving's weight as a
 * verified portion, so it can still be changed to grams (or ml) on Review & Confirm.
 */
export function fromCustomFood(food: CustomFoodDto): FoodItem {
  const per100g = (perServing: number) => (perServing / food.serving_grams) * 100;
  return {
    key: `custom-${food.id}-${food.updated_at}`,
    fdcId: null,
    foodName: food.name,
    brandName: null,
    quantity: 1,
    unit: SERVING_UNIT,
    isLiquid: food.is_liquid,
    portions: [{ unit: SERVING_UNIT, gramWeight: food.serving_grams }],
    per100g: {
      calories: per100g(food.calories),
      protein: per100g(food.protein),
      carbs: per100g(food.carbs),
      fat: per100g(food.fat),
      fiber: 0,
      sugar: 0,
      sodium: 0,
    },
  };
}
