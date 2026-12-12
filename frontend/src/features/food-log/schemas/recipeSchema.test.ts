import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { buildCustomFood, buildFoodResult } from '@/test/fixtures';
import { fromFoodResult } from '../model/foodItem';
import { ingredientFromFoodItem, toIngredientRequest } from '../model/recipe';
import { recipeFormValues, recipeSchema, toRecipeRequest, type RecipeForm } from './recipeSchema';

const chicken = ingredientFromFoodItem(
  fromFoodResult(buildFoodResult({ food_name: 'Chicken breast', calories: 165, protein: 31 })),
).ingredient;

const form = (overrides: Partial<RecipeForm> = {}): RecipeForm => ({
  name: ' Chicken pasta ',
  ingredients: [{ ingredient: chicken, amount: '200' }],
  ...overrides,
});

const messages = (values: RecipeForm) => {
  const result = recipeSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('recipeSchema', () => {
  it('reads the form into numbers ready to send', () => {
    const values = recipeSchema.parse(
      form({ ingredients: [{ ingredient: chicken, amount: '150,5' }] }),
    );
    expect(toRecipeRequest(values)).toEqual({
      name: 'Chicken pasta',
      ingredients: [toIngredientRequest({ ingredient: chicken, amount: 150.5 })],
    });
  });

  it('needs at least one ingredient', () => {
    expect(messages(form({ ingredients: [] }))).toEqual([
      'Add at least one ingredient from the food database.',
    ]);
  });

  it.each(['', '0', '-1', 'lots', '5001'])('rejects an amount of "%s"', (amount) => {
    expect(messages(form({ ingredients: [{ ingredient: chicken, amount }] }))).toEqual([
      'Enter 1 to 5,000.',
    ]);
  });

  it('keeps the whole recipe inside the limits of one food', () => {
    const heavy = form({
      ingredients: [
        { ingredient: chicken, amount: '5000' },
        { ingredient: { ...chicken, key: 'other' }, amount: '5000' },
      ],
    });
    expect(messages(heavy)).toEqual([
      'The recipe is too large: keep it under 5,000 g and 10,000 kcal.',
    ]);
  });

  it('explains a missing ingredient in Arabic', () => {
    useLanguageStore.getState().setLanguage('ar');
    expect(messages(form({ ingredients: [] }))).toEqual([
      'أضف مكوّنًا واحدًا على الأقل من قاعدة بيانات الأطعمة.',
    ]);
  });

  it('needs a name', () => {
    expect(messages(form({ name: '  ' }))).toEqual(['Give your food a name.']);
  });
});

describe('recipeFormValues', () => {
  it('starts a new recipe empty', () => {
    expect(recipeFormValues(null)).toEqual({ name: '', ingredients: [] });
  });

  it('fills the form from a saved recipe', () => {
    const saved = buildCustomFood({
      name: 'Chicken pasta',
      ingredients: [toIngredientRequest({ ingredient: chicken, amount: 250 })],
    });
    expect(recipeFormValues(saved)).toEqual({
      name: 'Chicken pasta',
      ingredients: [{ ingredient: chicken, amount: '250' }],
    });
  });
});
