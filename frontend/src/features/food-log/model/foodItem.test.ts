import { describe, expect, it } from 'vitest';
import { buildFoodResult } from '@/test/fixtures';
import {
  availableUnits,
  duplicateItem,
  formatQuantity,
  fromFoodResult,
  portionNutrition,
  quantityInGrams,
  quantityStep,
  toSubmitItem,
  totalNutrition,
  withPortion,
} from './foodItem';

const rice = () => fromFoodResult(buildFoodResult());

describe('fromFoodResult', () => {
  it('keeps per-100 g values and uses the serving as the starting portion', () => {
    const item = fromFoodResult(buildFoodResult({ serving_size: 85, serving_unit: 'g' }));
    expect(item).toMatchObject({ fdcId: 169757, quantity: 85, unit: 'g' });
    expect(item.per100g.calories).toBe(130);
  });

  it('falls back to 100 g (or 240 ml for liquids) and gives every food its own key', () => {
    const result = buildFoodResult({ serving_size: null, serving_unit: null });
    const first = fromFoodResult(result);
    expect(first).toMatchObject({ quantity: 100, unit: 'g' });
    expect(fromFoodResult(result).key).not.toBe(first.key);
    expect(duplicateItem(first).key).not.toBe(first.key);

    const drink = fromFoodResult(
      buildFoodResult({ is_liquid: true, serving_size: null, serving_unit: null }),
    );
    expect(drink).toMatchObject({ quantity: 240, unit: 'ml', isLiquid: true });
  });
});

describe('quantityInGrams', () => {
  it.each([
    [100, 'g', 100],
    [1, 'g', 1],
    [2, 'oz', 56.699],
    [1, 'lb', 453.592],
    [0.5, 'kg', 500],
    [250, 'ml', 250],
    [1.5, 'L', 1500],
    [1, 'fl oz', 29.5735],
    [2, 'cup', 480],
    [1, 'cups', 240],
    [3, 'tbsp', 45],
    [2, 'teaspoon', 10],
    [2, 'large egg', 100],
    [1, 'small egg', 38],
    [2, 'eggs', 100],
    [2, 'slice', 60],
    [1, 'bowl', 250],
    [1, 'piece', 80],
    [1, 'medium', 130],
    [30, 'handful', 30],
    [10, ' G ', 10],
  ])('%s %s = %s g', (quantity, unit, grams) => {
    expect(quantityInGrams(quantity, unit)).toBeCloseTo(grams, 3);
  });

  it('prefers verified food portions and liquid density over generic defaults', () => {
    const ricePortions = [{ unit: 'cup', gramWeight: 158 }];
    expect(quantityInGrams(1, 'cup', ricePortions)).toBe(158);
    expect(quantityInGrams(50, 'g', ricePortions)).toBe(50);

    const milkPortions = [
      { unit: 'ml', gramWeight: 1.0167 },
      { unit: 'cup', gramWeight: 244 },
    ];
    expect(quantityInGrams(250, 'ml', milkPortions)).toBeCloseTo(254.175, 2);
    expect(quantityInGrams(1, 'L', milkPortions)).toBeCloseTo(1016.7, 2);
  });
});

describe('portions', () => {
  it('scales per-100 g values to the portion, including 1 g and verified portions', () => {
    expect(portionNutrition(withPortion(rice(), 200))).toEqual({
      calories: 260,
      protein: 5.4,
      carbs: 56.4,
      fat: 0.6,
    });
    expect(portionNutrition(withPortion(rice(), 1, 'cup')).calories).toBe(312);

    const verifiedEgg = fromFoodResult(
      buildFoodResult({
        food_name: 'Egg, whole, cooked, hard-boiled',
        calories: 155,
        protein: 12.6,
        carbs: 1.1,
        fat: 10.6,
        portions: [{ unit: 'large egg', gram_weight: 50 }],
      }),
    );
    expect(portionNutrition(withPortion(verifiedEgg, 2, 'large egg'))).toEqual({
      calories: 155,
      protein: 12.6,
      carbs: 1.1,
      fat: 10.6,
    });
    expect(portionNutrition(withPortion(verifiedEgg, 1, 'g'))).toEqual({
      calories: 1.6,
      protein: 0.1,
      carbs: 0,
      fat: 0.1,
    });
  });

  it('sums several foods', () => {
    const totals = totalNutrition([withPortion(rice(), 100), withPortion(rice(), 50)]);
    expect(totals.calories).toBe(195);
  });

  it('builds the submit payload with scaled nutrients, the weight and the USDA id', () => {
    expect(toSubmitItem(withPortion(rice(), 150))).toEqual({
      food_name: 'Rice, white, long-grain, cooked',
      brand_name: null,
      quantity: 150,
      unit: 'g',
      grams: 150,
      calories: 195,
      protein: 4.1,
      carbs: 42.3,
      fat: 0.5,
      fiber: 0.6,
      sodium: 1.5,
      sugar: 0.2,
      nutritionix_food_id: '169757',
    });
    const unknown = fromFoodResult(buildFoodResult({ fdc_id: null }));
    expect(toSubmitItem(unknown)).not.toHaveProperty('nutritionix_food_id');
  });

  it('keeps the portions and liquid flag so the logged item can be edited later', () => {
    const egg = fromFoodResult(
      buildFoodResult({
        food_name: 'Egg, whole, raw',
        is_liquid: false,
        portions: [{ unit: 'large egg', gram_weight: 50 }],
      }),
    );
    expect(toSubmitItem(withPortion(egg, 2, 'large egg'))).toMatchObject({
      grams: 100,
      portions: [{ unit: 'large egg', gram_weight: 50 }],
      is_liquid: false,
    });
  });
});

describe('units', () => {
  it.each([
    ['Egg, whole, raw', 'g', ['large egg', 'medium egg', 'small egg', 'g', 'oz']],
    ['Milk, whole', 'ml', ['cup', 'fl oz', 'ml', 'L', 'tbsp', 'tsp', 'g']],
    ['Olive oil', 'tbsp', ['cup', 'fl oz', 'ml', 'L', 'tbsp', 'tsp', 'g']],
    ['Rice, cooked', 'g', ['cup', 'bowl', 'g', 'oz']],
    ['Bread, white', 'g', ['slice', 'g', 'oz']],
    ['Chicken breast', 'g', ['g', 'oz', 'lb', 'piece']],
  ])('always includes g (and L for drinks) for %s', (foodName, unit, units) => {
    expect(availableUnits({ foodName, unit })).toEqual(units);
  });

  it('builds unit lists from verified catalog portions for solids and drinks', () => {
    expect(
      availableUnits({
        foodName: 'Egg, whole, cooked',
        unit: 'large egg',
        portions: [
          { unit: 'large egg', gramWeight: 50 },
          { unit: 'small egg', gramWeight: 38 },
        ],
      }),
    ).toEqual(['g', 'large egg', 'small egg', 'oz']);

    expect(
      availableUnits({
        foodName: 'Milk, whole',
        unit: 'ml',
        isLiquid: true,
        portions: [
          { unit: 'ml', gramWeight: 1.0167 },
          { unit: 'L', gramWeight: 1016.7 },
          { unit: 'cup', gramWeight: 244 },
        ],
      }),
    ).toEqual(['ml', 'L', 'cup', 'g', 'fl oz']);
  });

  it('falls back to the full unit list', () => {
    expect(availableUnits({ foodName: 'Apple', unit: 'g' })).toHaveLength(13);
  });

  it('steps g and ml by 10, L by 0.5, everything else by 1', () => {
    expect(quantityStep('g')).toBe(10);
    expect(quantityStep('ML')).toBe(10);
    expect(quantityStep('L')).toBe(0.5);
    expect(quantityStep('cup')).toBe(1);
  });

  it('formats quantities without float noise', () => {
    expect(formatQuantity(100)).toBe('100');
    expect(formatQuantity(1.5)).toBe('1.5');
    expect(formatQuantity(28.35 + 10)).toBe('38.35');
  });
});
