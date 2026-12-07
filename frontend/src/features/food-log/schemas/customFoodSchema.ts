import { z } from 'zod';
import type { CustomFoodDto, CustomFoodRequestDto } from '@/types/api';
import { CUSTOM_FOOD_LIMITS } from './limits';

const { nameMax, servingGramsMax, caloriesMax, macroGramsMax } = CUSTOM_FOOD_LIMITS;

/**
 * A number typed in a text box ("12,5" is read as 12.5). Left empty it is 0, unless it is
 * `required`. `positive` rejects 0 as well.
 */
function amountField(max: number, message: string, { required = false, positive = false } = {}) {
  return z
    .string()
    .trim()
    .refine((text) => !required || text.length > 0, message)
    .transform((text) => (text === '' ? 0 : Number(text.replace(',', '.'))))
    .pipe(
      z
        .number({ error: message })
        .refine((value) => (positive ? value > 0 : value >= 0), message)
        .refine((value) => value <= max, message),
    );
}

/** Create / edit one of the user's foods. Nutrients are for one serving. */
export const customFoodSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Give your food a name.')
    .max(nameMax, `Keep the name under ${nameMax} characters.`),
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

export function toCustomFoodRequest(values: CustomFoodValues): CustomFoodRequestDto {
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
