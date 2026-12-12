import { describe, expect, it } from 'vitest';
import { buildFoodResult, buildLogItem } from '@/test/fixtures';
import { fromFoodResult, toSubmitItem } from './foodItem';
import { displayFoodName, namesOf } from './foodName';
import { fromLoggedItem } from './loggedItem';
import { ingredientFromDto, ingredientFromFoodItem, toIngredientRequest } from './recipe';

const RICE_AR = 'أرز، أبيض، حبة طويلة، مطبوخ';

describe('displayFoodName', () => {
  it('shows the Arabic name in Arabic when there is one', () => {
    const rice = { foodName: 'Rice, white', foodNameAr: RICE_AR };
    expect(displayFoodName(rice, 'ar')).toBe(RICE_AR);
    expect(displayFoodName(rice, 'en')).toBe('Rice, white');
  });

  it('falls back to the English name', () => {
    expect(displayFoodName({ foodName: 'Rice, white' }, 'ar')).toBe('Rice, white');
    expect(displayFoodName({ foodName: 'Rice', foodNameAr: '' }, 'ar')).toBe('Rice');
  });

  it('reads the names of an API item', () => {
    expect(namesOf({ food_name: 'Rice', food_name_ar: RICE_AR })).toEqual({
      foodName: 'Rice',
      foodNameAr: RICE_AR,
    });
    expect(namesOf({ food_name: 'Rice' })).toEqual({ foodName: 'Rice', foodNameAr: null });
  });
});

describe('the Arabic name travels with the food', () => {
  it('from a search result to the logged item', () => {
    const item = fromFoodResult(buildFoodResult({ food_name_ar: RICE_AR }));
    expect(item.foodNameAr).toBe(RICE_AR);
    expect(toSubmitItem(item).food_name_ar).toBe(RICE_AR);
  });

  it('is left out when the server has none', () => {
    const item = fromFoodResult(buildFoodResult({ food_name_ar: null }));
    expect(item).not.toHaveProperty('foodNameAr');
    expect(toSubmitItem(item)).not.toHaveProperty('food_name_ar');
  });

  it('from a logged item back into the editor', () => {
    expect(fromLoggedItem(buildLogItem({ food_name_ar: RICE_AR })).foodNameAr).toBe(RICE_AR);
    expect(fromLoggedItem(buildLogItem())).not.toHaveProperty('foodNameAr');
  });

  it('into a recipe ingredient and back', () => {
    const line = ingredientFromFoodItem(fromFoodResult(buildFoodResult({ food_name_ar: RICE_AR })));
    const request = toIngredientRequest(line);
    expect(request.food_name_ar).toBe(RICE_AR);
    expect(ingredientFromDto(request).ingredient.foodNameAr).toBe(RICE_AR);
  });
});
