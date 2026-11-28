import { describe, expect, it } from 'vitest';
import { buildLogItem } from '@/test/fixtures';
import { availableUnits, itemAmount, withPortion } from './foodItem';
import { fromLoggedItem } from './loggedItem';

const boiledEggs = buildLogItem({
  id: 31,
  food_name: 'Egg, whole, cooked, hard-boiled',
  quantity: 2,
  unit: 'large egg',
  grams: 100,
  portions: [
    { unit: 'large egg', gram_weight: 50 },
    { unit: 'small egg', gram_weight: 38 },
  ],
  is_liquid: false,
  calories: 155,
  protein: 12.6,
  carbs: 1.1,
  fat: 10.6,
});

describe('fromLoggedItem', () => {
  it('turns the stored nutrients back into per-100 g values with the food’s portions', () => {
    const item = fromLoggedItem(boiledEggs);
    expect(item).toMatchObject({
      foodName: 'Egg, whole, cooked, hard-boiled',
      quantity: 2,
      unit: 'large egg',
      isLiquid: false,
      portions: [
        { unit: 'large egg', gramWeight: 50 },
        { unit: 'small egg', gramWeight: 38 },
      ],
    });
    expect(item.per100g.calories).toBeCloseTo(155);
    expect(item.per100g.protein).toBeCloseTo(12.6);
    expect(availableUnits(item)).toEqual(['g', 'large egg', 'small egg', 'oz']);
  });

  it('saves the same numbers when nothing changed', () => {
    expect(itemAmount(fromLoggedItem(boiledEggs))).toMatchObject({
      quantity: 2,
      unit: 'large egg',
      grams: 100,
      calories: 155,
      protein: 12.6,
      carbs: 1.1,
      fat: 10.6,
    });
  });

  it('recalculates a new amount in another unit', () => {
    const threeSmall = withPortion(fromLoggedItem(boiledEggs), 3, 'small egg');
    expect(itemAmount(threeSmall)).toMatchObject({
      quantity: 3,
      unit: 'small egg',
      grams: 114,
      calories: 176.7,
    });
  });

  it('scales an older item (no grams kept) exactly in its own unit', () => {
    const older = fromLoggedItem(
      buildLogItem({ quantity: 2, unit: 'cup', calories: 400, protein: 8, grams: null }),
    );
    expect(itemAmount(withPortion(older, 1, 'cup'))).toMatchObject({ calories: 200, protein: 4 });
  });

  it('gives each saved amount its own key, so the editor reopens on the new amount', () => {
    expect(fromLoggedItem(boiledEggs).key).not.toBe(
      fromLoggedItem({ ...boiledEggs, quantity: 3 }).key,
    );
  });
});
