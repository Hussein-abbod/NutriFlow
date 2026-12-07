import { describe, expect, it } from 'vitest';
import { buildCustomFood } from '@/test/fixtures';
import { fromCustomFood, SERVING_UNIT } from './customFood';
import { availableUnits, itemAmount, portionNutrition, withPortion } from './foodItem';

describe('fromCustomFood', () => {
  const lasagna = fromCustomFood(buildCustomFood());

  it('starts at one serving with the values the user entered', () => {
    expect(lasagna.foodName).toBe("Mum's lasagna");
    expect(lasagna.brandName).toBeNull();
    expect(lasagna.fdcId).toBeNull();
    expect([lasagna.quantity, lasagna.unit]).toEqual([1, SERVING_UNIT]);
    expect(portionNutrition(lasagna)).toEqual({ calories: 520, protein: 28, carbs: 45, fat: 24 });
  });

  it('scales with servings and converts to grams through the serving weight', () => {
    expect(portionNutrition(withPortion(lasagna, 2)).calories).toBe(1040);
    expect(portionNutrition(withPortion(lasagna, 175, 'g')).calories).toBe(260);
    expect(availableUnits(lasagna)).toEqual(['g', SERVING_UNIT, 'oz']);
  });

  it('sends the weight of the servings, so the logged item can be edited later', () => {
    expect(itemAmount(withPortion(lasagna, 1.5))).toMatchObject({
      quantity: 1.5,
      unit: SERVING_UNIT,
      grams: 525,
      calories: 780,
      fiber: 0,
      sodium: 0,
      sugar: 0,
    });
  });

  it('offers millilitres for drinks', () => {
    const smoothie = fromCustomFood(
      buildCustomFood({ name: 'Smoothie', serving_grams: 300, is_liquid: true, calories: 210 }),
    );
    expect(availableUnits(smoothie)).toEqual(['ml', 'L', SERVING_UNIT, 'g', 'fl oz']);
    expect(portionNutrition(withPortion(smoothie, 150, 'ml')).calories).toBe(105);
  });

  it('gets a new key when the food is changed', () => {
    const changed = fromCustomFood(buildCustomFood({ updated_at: '2026-12-08T10:00:00Z' }));
    expect(changed.key).not.toBe(lasagna.key);
  });
});
