import { z } from 'zod';
import { translated } from '@/lib/i18n';
import type { CustomFoodDto, CustomFoodRecipeRequestDto } from '@/types/api';
import {
  ingredientFromDto,
  recipeTotals,
  toIngredientRequest,
  type RecipeIngredient,
} from '../model/recipe';
import { amountField, foodNameField, limitError } from './foodFields';
import { CUSTOM_FOOD_LIMITS } from './limits';

const { ingredientsMax, ingredientGramsMax, servingGramsMax, caloriesMax, macroGramsMax } =
  CUSTOM_FOOD_LIMITS;

const ingredientAmount = amountField(
  ingredientGramsMax,
  limitError('addFood:errors.ingredientAmount', { max: ingredientGramsMax }),
  { required: true, positive: true },
);

/** A recipe: catalog foods with their amounts. The whole recipe is one serving. */
export const recipeSchema = z
  .object({
    name: foodNameField,
    ingredients: z
      .array(z.object({ ingredient: z.custom<RecipeIngredient>(), amount: ingredientAmount }))
      .min(1, translated('addFood:errors.noIngredients'))
      .max(ingredientsMax, {
        error: limitError('addFood:errors.tooManyIngredients', { max: ingredientsMax }),
      }),
  })
  .superRefine(({ ingredients }, context) => {
    // An amount out of range already has its own message on the field.
    const amountsValid = ingredients.every(
      ({ amount }) => amount > 0 && amount <= ingredientGramsMax,
    );
    if (!amountsValid) return;
    const { grams, total } = recipeTotals(ingredients);
    const tooLarge =
      grams > servingGramsMax ||
      total.calories > caloriesMax ||
      Math.max(total.protein, total.carbs, total.fat) > macroGramsMax;
    if (tooLarge) {
      context.addIssue({
        code: 'custom',
        path: ['ingredients'],
        message: limitError('addFood:errors.recipeTooLarge', {
          grams: servingGramsMax,
          calories: caloriesMax,
        })(),
      });
    }
  });
export type RecipeForm = z.input<typeof recipeSchema>;
export type RecipeValues = z.output<typeof recipeSchema>;
export type RecipeFormLine = RecipeForm['ingredients'][number];

/** The form for a new recipe (no ingredients yet) or for changing `food`. */
export function recipeFormValues(food: CustomFoodDto | null): RecipeForm {
  if (!food) return { name: '', ingredients: [] };
  return {
    name: food.name,
    ingredients: food.ingredients.map((dto) => {
      const line = ingredientFromDto(dto);
      return { ingredient: line.ingredient, amount: String(line.amount) };
    }),
  };
}

export function toRecipeRequest(values: RecipeValues): CustomFoodRecipeRequestDto {
  return {
    name: values.name,
    ingredients: values.ingredients.map(toIngredientRequest),
  };
}
