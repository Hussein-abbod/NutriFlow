import { describe, expect, it } from 'vitest';
import { buildFoodResult } from '@/test/fixtures';
import { fromFoodResult } from './foodItem';
import {
  ingredientFromDto,
  ingredientFromFoodItem,
  ingredientIdentity,
  lineNutrition,
  recipeTotals,
  toIngredientRequest,
} from './recipe';

const tomato = fromFoodResult(
  buildFoodResult({
    fdc_id: 170457,
    food_name: 'Tomato, raw',
    calories: 18,
    protein: 0.9,
    carbs: 4,
    fat: 0.2,
  }),
);
const chicken = fromFoodResult(
  buildFoodResult({
    fdc_id: 171477,
    food_name: 'Chicken breast, cooked',
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
  }),
);

describe('ingredientFromFoodItem', () => {
  it('weighs a solid food in grams, starting at the amount the catalog suggests', () => {
    const line = ingredientFromFoodItem({ ...tomato, quantity: 123, unit: 'g' });
    expect(line.amount).toBe(123);
    expect(line.ingredient).toMatchObject({ unit: 'g', gramsPerUnit: 1, foodName: 'Tomato, raw' });
    expect(line.ingredient.key).toBe(ingredientIdentity(tomato));
  });

  it('starts at 100 when the catalog suggests another unit', () => {
    expect(ingredientFromFoodItem({ ...tomato, quantity: 1, unit: 'medium' }).amount).toBe(100);
  });

  it('measures a drink in ml through its density', () => {
    const milk = {
      ...tomato,
      foodName: 'Milk',
      isLiquid: true,
      quantity: 240,
      unit: 'ml',
      portions: [{ unit: 'ml', gramWeight: 1.03 }],
    };
    const line = ingredientFromFoodItem(milk);
    expect(line.ingredient).toMatchObject({ unit: 'ml', gramsPerUnit: 1.03 });
    expect(line.amount).toBe(240);
    expect(toIngredientRequest(line).grams).toBe(247.2);
  });
});

describe('recipeTotals', () => {
  const chickenLine = { ...ingredientFromFoodItem(chicken), amount: 200 };
  const lines = [{ ...ingredientFromFoodItem(tomato), amount: 100 }, chickenLine];

  it('adds up the ingredients for the whole recipe', () => {
    expect(lineNutrition(chickenLine).calories).toBe(330);
    const totals = recipeTotals(lines);
    expect(totals.grams).toBe(300);
    expect(totals.total).toEqual({ calories: 348, protein: 62.9, carbs: 4, fat: 7.4 });
  });

  it('is empty without ingredients', () => {
    expect(recipeTotals([])).toEqual({
      grams: 0,
      total: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    });
  });
});

describe('saved ingredients', () => {
  it('round-trips through the API shape', () => {
    const line = { ...ingredientFromFoodItem(chicken), amount: 200 };
    const dto = toIngredientRequest(line);
    expect(dto).toEqual({
      food_name: 'Chicken breast, cooked',
      brand_name: null,
      fdc_id: 171477,
      amount: 200,
      unit: 'g',
      grams: 200,
      calories_per_100g: 165,
      protein_per_100g: 31,
      carbs_per_100g: 0,
      fat_per_100g: 3.6,
    });
    expect(ingredientFromDto(dto)).toEqual(line);
  });

  it('keeps the density of a drink saved in ml', () => {
    const dto = { ...toIngredientRequest(ingredientFromFoodItem(tomato)), unit: 'ml' as const };
    const line = ingredientFromDto({ ...dto, amount: 200, grams: 206 });
    expect(line.ingredient.gramsPerUnit).toBe(1.03);
  });

  it('sends no catalog id for a food without one', () => {
    const line = ingredientFromFoodItem({ ...tomato, fdcId: null });
    expect(toIngredientRequest(line).fdc_id).toBeNull();
  });
});
