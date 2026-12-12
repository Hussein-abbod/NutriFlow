import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { buildCustomFood } from '@/test/fixtures';
import {
  customFoodFormValues,
  customFoodSchema,
  toCustomFoodRequest,
  type CustomFoodForm,
} from './customFoodSchema';

const valid: CustomFoodForm = {
  name: '  Chicken shawarma plate ',
  servingSize: '450',
  servingUnit: 'g',
  calories: '780',
  protein: '42,5',
  carbs: '',
  fat: '31',
};

const errorsOf = (form: CustomFoodForm) => {
  const result = customFoodSchema.safeParse(form);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
};

describe('customFoodSchema', () => {
  it('trims the name, reads comma decimals and treats empty macros as 0', () => {
    const values = customFoodSchema.parse(valid);
    expect(toCustomFoodRequest(values)).toEqual({
      name: 'Chicken shawarma plate',
      serving_grams: 450,
      is_liquid: false,
      calories: 780,
      protein: 42.5,
      carbs: 0,
      fat: 31,
    });
  });

  it('marks millilitre servings as a drink', () => {
    const values = customFoodSchema.parse({ ...valid, servingUnit: 'ml' });
    expect(toCustomFoodRequest(values).is_liquid).toBe(true);
  });

  it('requires a name, a serving size and the calories', () => {
    expect(errorsOf({ ...valid, name: '   ', servingSize: '', calories: '' })).toEqual({
      name: 'Give your food a name.',
      servingSize: 'Enter a serving size above 0, up to 5,000.',
      calories: 'Enter calories from 0 to 10,000.',
    });
  });

  it('explains the errors in Arabic with the limits written for Arabic', () => {
    useLanguageStore.getState().setLanguage('ar');
    expect(errorsOf({ ...valid, name: '', calories: '10001', fat: '1001' })).toEqual({
      name: 'أعطِ طعامك اسمًا.',
      calories: 'أدخل سعرات من 0 إلى 10,000.',
      fat: 'أدخل من 0 إلى 1,000 غ.',
    });
  });

  it.each([
    ['servingSize', '0'],
    ['servingSize', '5001'],
    ['calories', '-5'],
    ['calories', '10001'],
    ['protein', '1001'],
    ['fat', 'abc'],
    ['carbs', 'Infinity'],
  ] as const)('rejects %s = %s', (field, value) => {
    expect(errorsOf({ ...valid, [field]: value })).toHaveProperty(field);
  });

  it('rejects a name longer than the backend allows', () => {
    expect(errorsOf({ ...valid, name: 'x'.repeat(101) })).toEqual({
      name: 'Keep the name under 100 characters.',
    });
  });
});

describe('customFoodFormValues', () => {
  it('starts a new food at a 100 g serving', () => {
    expect(customFoodFormValues(null)).toMatchObject({ servingSize: '100', servingUnit: 'g' });
  });

  it('fills the form from a saved food', () => {
    const drink = buildCustomFood({ is_liquid: true, serving_grams: 250, calories: 120 });
    expect(customFoodFormValues(drink)).toEqual({
      name: "Mum's lasagna",
      servingSize: '250',
      servingUnit: 'ml',
      calories: '120',
      protein: '28',
      carbs: '45',
      fat: '24',
    });
  });
});
