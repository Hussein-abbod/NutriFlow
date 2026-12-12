import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { showSnackbar } from '@/components';
import type { CustomFoodDto } from '@/types/api';
import type { FoodItem } from '../model/foodItem';
import {
  ingredientFromFoodItem,
  ingredientIdentity,
  recipeTotals,
  type RecipeLine,
} from '../model/recipe';
import { formatLimit, parseAmount } from '../schemas/foodFields';
import { CUSTOM_FOOD_LIMITS } from '../schemas/limits';
import {
  recipeFormValues,
  recipeSchema,
  type RecipeForm,
  type RecipeValues,
} from '../schemas/recipeSchema';

/** A typed amount as a number for the live totals; what cannot be read counts as 0. */
const readAmount = (text: string) => {
  const value = parseAmount(text);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/**
 * The recipe form: name and ingredients picked from the food catalog with their amounts. The
 * totals follow every keystroke.
 */
export function useRecipeForm(food: CustomFoodDto | null) {
  const { t } = useTranslation('addFood');
  const form = useForm<RecipeForm, unknown, RecipeValues>({
    resolver: zodResolver(recipeSchema),
    defaultValues: recipeFormValues(food),
  });
  const ingredients = useFieldArray({ control: form.control, name: 'ingredients' });
  const watchedLines = useWatch({ control: form.control, name: 'ingredients' });

  const lines: RecipeLine[] = watchedLines.map((line) => ({
    ingredient: line.ingredient,
    amount: readAmount(line.amount),
  }));
  const totals = recipeTotals(lines);

  const addedKeys = new Set(watchedLines.map((line) => line.ingredient.key));
  const isAdded = (item: FoodItem) => addedKeys.has(ingredientIdentity(item));

  /** Add a search result to the recipe, or take it out when it is already in. */
  const toggle = (item: FoodItem) => {
    const key = ingredientIdentity(item);
    const index = watchedLines.findIndex((line) => line.ingredient.key === key);
    if (index >= 0) {
      ingredients.remove(index);
      return;
    }
    if (watchedLines.length >= CUSTOM_FOOD_LIMITS.ingredientsMax) {
      showSnackbar(
        t('errors.tooManyIngredients', { max: formatLimit(CUSTOM_FOOD_LIMITS.ingredientsMax) }),
        'error',
      );
      return;
    }
    const line = ingredientFromFoodItem(item);
    ingredients.append({ ingredient: line.ingredient, amount: String(line.amount) });
    form.clearErrors('ingredients');
  };

  return { form, ingredients, lines, totals, isAdded, toggle };
}

export type RecipeFormState = ReturnType<typeof useRecipeForm>;
