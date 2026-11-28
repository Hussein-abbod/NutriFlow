import { describe, expect, it } from 'vitest';
import { percentOf, progressOf, summarizeNutrition } from './nutrients';

const targets = {
  daily_calories_target: 2400,
  daily_protein_target: 150,
  daily_carbs_target: 280,
  daily_fat_target: 70,
};
const day = { total_calories: 600, total_protein: 45, total_carbs: 70, total_fat: 20 };

describe('summarizeNutrition', () => {
  it('pairs what was eaten with the user’s targets', () => {
    const summary = summarizeNutrition(targets, day);
    expect(summary.calories).toMatchObject({ eaten: 600, target: 2400, unit: 'kcal' });
    expect(summary.protein).toMatchObject({ eaten: 45, target: 150, unit: 'g' });
    expect(summary.carbs).toMatchObject({ eaten: 70, target: 280 });
    expect(summary.fat).toMatchObject({ eaten: 20, target: 70 });
  });

  it('falls back to 2000 kcal and a 20/55/25 split without targets', () => {
    const summary = summarizeNutrition(
      {
        daily_calories_target: null,
        daily_protein_target: null,
        daily_carbs_target: 0,
        daily_fat_target: null,
      },
      null,
    );
    expect(summary.calories).toMatchObject({ eaten: 0, target: 2000 });
    expect(summary.protein.target).toBe(100);
    expect(summary.carbs.target).toBe(275);
    expect(summary.fat.target).toBe(56);
  });

  it('works before the user has loaded', () => {
    expect(summarizeNutrition(null, day).calories.target).toBe(2000);
  });
});

describe('progressOf / percentOf', () => {
  const nutrient = (eaten: number, target: number) => ({
    key: 'calories' as const,
    label: 'Calories',
    unit: 'kcal' as const,
    eaten,
    target,
  });

  it('caps the ring at full but reports the real percentage', () => {
    expect(progressOf(nutrient(500, 2000))).toBe(0.25);
    expect(progressOf(nutrient(2600, 2000))).toBe(1);
    expect(percentOf(nutrient(2600, 2000))).toBe(130);
  });

  it('is zero for a zero target', () => {
    expect(progressOf(nutrient(10, 0))).toBe(0);
    expect(percentOf(nutrient(10, 0))).toBe(0);
  });
});
