import { describe, expect, it } from 'vitest';
import { fromFoodResult, portionNutrition, type FoodItem } from '@/features/food-log';
import { buildDraftEggs, buildDraftMilk } from '@/test/coachHandlers';
import { formatCalories, formatGrams, portionAmount, withUnit } from './foodDraft';

const eggs = (): FoodItem => fromFoodResult(buildDraftEggs());
const milk = (): FoodItem => fromFoodResult(buildDraftMilk());

describe('portionAmount', () => {
  it('shows what counted portions weigh, drinks in ml', () => {
    expect(portionAmount(eggs())).toBe('100 g');
    expect(portionAmount(milk())).toBe('240 ml');
    expect(portionAmount({ ...milk(), quantity: 2.5, unit: 'L' })).toBe('2,500 ml');
    expect(portionAmount({ ...eggs(), quantity: 0.1 })).toBe('5 g');
  });

  it('is empty when the amount is already in g or ml', () => {
    expect(portionAmount({ ...eggs(), quantity: 120, unit: 'g' })).toBeNull();
    expect(portionAmount({ ...milk(), quantity: 300, unit: 'ml' })).toBeNull();
  });

  it('treats drinks without a density as 1 g per ml', () => {
    expect(portionAmount({ ...milk(), portions: [] })).toBe('240 ml');
  });
});

describe('withUnit', () => {
  it('keeps the portion when the unit changes', () => {
    const inGrams = withUnit(eggs(), 'g');
    expect([inGrams.quantity, inGrams.unit]).toEqual([100, 'g']);
    expect(portionNutrition(inGrams)).toEqual(portionNutrition(eggs()));

    const backToEggs = withUnit({ ...inGrams, quantity: 150 }, 'large egg');
    expect([backToEggs.quantity, backToEggs.unit]).toEqual([3, 'large egg']);
  });

  it('rounds g and ml to whole numbers and never reaches zero', () => {
    expect(withUnit(milk(), 'ml').quantity).toBe(240);
    expect(withUnit({ ...eggs(), quantity: 0.001 }, 'g').quantity).toBe(0.01);
  });
});

describe('number formats', () => {
  it('groups thousands and trims float noise', () => {
    expect(formatCalories(1234.6)).toBe('1,235');
    expect(formatGrams(24.299999)).toBe('24.3');
    expect(formatGrams(1240.55)).toBe('1,240.6');
    expect(formatGrams(12)).toBe('12');
  });
});
