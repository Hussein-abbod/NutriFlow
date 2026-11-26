import { useState } from 'react';
import { showSnackbar } from '@/components';
import {
  fromFoodResult,
  toIsoDay,
  toSubmitItem,
  totalNutrition,
  withPortion,
  type FoodItem,
} from '@/features/food-log';
import { getErrorMessage } from '@/lib/api';
import type { CoachFoodDraftDto, MealType } from '@/types/api';
import { useLogFoodDraft } from '../api/useCoachChat';
import { withUnit } from '../utils/foodDraft';

/**
 * The foods of one coach message while the user checks them: amounts, units and the meal can
 * change and items can be removed; "Add" logs them on today's date.
 */
export function useFoodDraft(messageId: number, draft: CoachFoodDraftDto) {
  const [items, setItems] = useState<FoodItem[]>(() => draft.items.map(fromFoodResult));
  const [meal, setMeal] = useState<MealType | null>(draft.meal_type);
  const logDraft = useLogFoodDraft();

  const update = (key: string, change: (item: FoodItem) => FoodItem) =>
    setItems((current) => current.map((item) => (item.key === key ? change(item) : item)));

  const add = () => {
    if (meal === null || items.length === 0) return;
    logDraft.mutate(
      {
        messageId,
        body: {
          meal_type: meal,
          log_method: 'text',
          log_date: toIsoDay(new Date()),
          items: items.map(toSubmitItem),
        },
      },
      // On success the card turns into the "Added to …" note (the message is now logged).
      { onError: (error) => showSnackbar(getErrorMessage(error), 'error') },
    );
  };

  return {
    items,
    meal,
    setMeal,
    totals: totalNutrition(items),
    setQuantity: (key: string, quantity: number) =>
      update(key, (item) => withPortion(item, quantity)),
    setUnit: (key: string, unit: string) => update(key, (item) => withUnit(item, unit)),
    remove: (key: string) => setItems((current) => current.filter((item) => item.key !== key)),
    add,
    adding: logDraft.isPending,
  };
}
