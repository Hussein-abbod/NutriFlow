import type { FoodLogItemDto } from '@/types/api';
import { quantityInGrams, type FoodItem } from './foodItem';

/**
 * A logged food as an editable item: its stored nutrients turned back into per-100 g values.
 * Items logged before `grams` was kept get their weight from the same unit conversion used
 * when saving, so changing the amount in the same unit scales exactly.
 */
export function fromLoggedItem(item: FoodLogItemDto): FoodItem {
  const quantity = item.quantity !== null && item.quantity > 0 ? item.quantity : 1;
  const unit = item.unit?.trim() || 'g';
  const portions = (item.portions ?? []).map((p) => ({ unit: p.unit, gramWeight: p.gram_weight }));
  const grams =
    item.grams != null && item.grams > 0 ? item.grams : quantityInGrams(quantity, unit, portions);
  const per100g = (value: number | null | undefined) =>
    grams > 0 ? ((value ?? 0) / grams) * 100 : 0;

  return {
    // The amount is part of the key: a re-opened sheet starts from the saved amount.
    key: `logged-${item.id}-${quantity}-${unit}`,
    fdcId: null,
    foodName: item.food_name,
    ...(item.food_name_ar && { foodNameAr: item.food_name_ar }),
    brandName: item.brand_name,
    quantity,
    unit,
    ...(item.is_liquid != null && { isLiquid: item.is_liquid }),
    ...(portions.length > 0 && { portions }),
    per100g: {
      calories: per100g(item.calories),
      protein: per100g(item.protein),
      carbs: per100g(item.carbs),
      fat: per100g(item.fat),
      fiber: per100g(item.fiber),
      sugar: per100g(item.sugar),
      sodium: per100g(item.sodium),
    },
  };
}
