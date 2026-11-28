import { describe, expect, it } from 'vitest';
import { buildFoodLog } from '@/test/fixtures';
import { formatGrams, mealTotals } from './mealTotals';

describe('mealTotals', () => {
  it('adds up every log of the meal', () => {
    const totals = mealTotals([
      buildFoodLog({ total_calories: 300, total_protein: 20, total_carbs: 30, total_fat: 10 }),
      buildFoodLog({ total_calories: 150, total_protein: 5.5, total_carbs: null, total_fat: 2 }),
    ]);
    expect(totals).toEqual({ calories: 450, protein: 25.5, carbs: 30, fat: 12 });
  });

  it('is all zero without logs', () => {
    expect(mealTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe('formatGrams', () => {
  it('keeps one decimal for small amounts and rounds larger ones', () => {
    expect(formatGrams(0)).toBe('0');
    expect(formatGrams(0.74)).toBe('0.7');
    expect(formatGrams(9.5)).toBe('9.5');
    expect(formatGrams(12.6)).toBe('13');
    expect(formatGrams(46.5)).toBe('47');
  });

  it('shows a dash for an unknown amount', () => {
    expect(formatGrams(null)).toBe('–');
  });
});
