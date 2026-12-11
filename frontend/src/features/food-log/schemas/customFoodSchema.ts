import { z } from 'zod';
import type { CustomFoodDto, CustomFoodValuesRequestDto } from '@/types/api';
import { amountField, foodNameField } from './foodFields';
import { CUSTOM_FOOD_LIMITS } from './limits';

const { servingGramsMax, caloriesMax, macroGramsMax } = CUSTOM_FOOD_LIMITS;

/** Create / edit one of the user's foods. Nutrients are for one serving. */
export const customFoodSchema = z.object({
  name: foodNameField,
  servingSize: amountField(
    servingGramsMax,
    `Enter a serving size above 0, up to ${servingGramsMax.toLocaleString('en')}.`,
    { required: true, positive: true },
  ),
  servingUnit: z.enum(['g', 'ml']),
  calories: amountField(
    caloriesMax,
    `Enter calories from 0 to ${caloriesMax.toLocaleString('en')}.`,
    { required: true },
  ),
  protein: amountField(macroGramsMax, `Enter 0 to ${macroGramsMax} g.`),
  carbs: amountField(macroGramsMax, `Enter 0 to ${macroGramsMax} g.`),
  fat: amountField(macroGramsMax, `Enter 0 to ${macroGramsMax} g.`),
});
export type CustomFoodForm = z.input<typeof customFoodSchema>;
export type CustomFoodValues = z.output<typeof customFoodSchema>;

/** The form for a new food (100 g serving) or for changing `food`. */
export function customFoodFormValues(food: CustomFoodDto | null): CustomFoodForm {
  if (!food) {
    return {
      name: '',
      servingSize: '100',
      servingUnit: 'g',
      calories: '',
      protein: '',
      carbs: '',
      fat: '',
    };
  }
  return {
    name: food.name,
    servingSize: String(food.serving_grams),
    servingUnit: food.is_liquid ? 'ml' : 'g',
    calories: String(food.calories),
    protein: String(food.protein),
    carbs: String(food.carbs),
    fat: String(food.fat),
  };
}

export function toCustomFoodRequest(values: CustomFoodValues): CustomFoodValuesRequestDto {
  return {
    name: values.name,
    serving_grams: values.servingSize,
    is_liquid: values.servingUnit === 'ml',
    calories: values.calories,
    protein: values.protein,
    carbs: values.carbs,
    fat: values.fat,
  };
}
