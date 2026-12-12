import type { CustomFoodIngredientDto } from '@/types/api';
import { quantityInGrams, type FoodItem, type PortionNutrition } from './foodItem';

/** A catalog food in a recipe. Its amount is typed by the user in `unit`. */
export interface RecipeIngredient {
  /** Client-only key of the catalog food, so it is added to a recipe only once. */
  key: string;
  foodName: string;
  foodNameAr?: string;
  brandName: string | null;
  fdcId: number | null;
  unit: 'g' | 'ml';
  /** Grams in 1 `unit`: 1 for g, the drink's density for ml. */
  gramsPerUnit: number;
  per100g: PortionNutrition;
}

/** An ingredient and how much of it goes in (in its `unit`). */
export interface RecipeLine {
  ingredient: RecipeIngredient;
  amount: number;
}

export interface RecipeTotals {
  /** Weight of the whole recipe in grams. */
  grams: number;
  /** Nutrients of the whole recipe (one serving of the saved food). */
  total: PortionNutrition;
}

const DEFAULT_AMOUNT = 100;
const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

/** Same catalog food, whatever the amount (search results get a new key on every search). */
export const ingredientIdentity = (food: Pick<RecipeIngredient, 'fdcId' | 'foodName'>) =>
  `${food.fdcId ?? ''}|${food.foodName.toLowerCase()}`;

/**
 * A search result as an ingredient: weighed in g (ml for drinks), starting at the amount the
 * catalog suggests when it is in g / ml, else 100.
 */
export function ingredientFromFoodItem(item: FoodItem): RecipeLine {
  const unit = item.isLiquid ? 'ml' : 'g';
  const gramsPerUnit = unit === 'ml' ? quantityInGrams(1, 'ml', item.portions) : 1;
  const suggested = item.unit.toLowerCase() === unit ? item.quantity : DEFAULT_AMOUNT;
  return {
    ingredient: {
      key: ingredientIdentity(item),
      foodName: item.foodName,
      ...(item.foodNameAr && { foodNameAr: item.foodNameAr }),
      brandName: item.brandName,
      fdcId: item.fdcId,
      unit,
      gramsPerUnit,
      per100g: {
        calories: item.per100g.calories,
        protein: item.per100g.protein,
        carbs: item.per100g.carbs,
        fat: item.per100g.fat,
      },
    },
    amount: round(suggested, 2),
  };
}

/** A saved ingredient, ready to change its amount. */
export function ingredientFromDto(dto: CustomFoodIngredientDto): RecipeLine {
  const ingredient = {
    foodName: dto.food_name,
    brandName: dto.brand_name,
    fdcId: dto.fdc_id,
  };
  return {
    ingredient: {
      ...ingredient,
      ...(dto.food_name_ar && { foodNameAr: dto.food_name_ar }),
      key: ingredientIdentity(ingredient),
      unit: dto.unit,
      gramsPerUnit: dto.amount > 0 ? dto.grams / dto.amount : 1,
      per100g: {
        calories: dto.calories_per_100g,
        protein: dto.protein_per_100g,
        carbs: dto.carbs_per_100g,
        fat: dto.fat_per_100g,
      },
    },
    amount: dto.amount,
  };
}

export const lineGrams = ({ ingredient, amount }: RecipeLine) => amount * ingredient.gramsPerUnit;

/** The nutrients `amount` of the ingredient gives. */
export function lineNutrition(line: RecipeLine): PortionNutrition {
  const factor = lineGrams(line) / 100;
  const { per100g } = line.ingredient;
  return {
    calories: per100g.calories * factor,
    protein: per100g.protein * factor,
    carbs: per100g.carbs * factor,
    fat: per100g.fat * factor,
  };
}

/** The whole recipe, rounded to 0.1 like the server stores it. */
export function recipeTotals(lines: readonly RecipeLine[]): RecipeTotals {
  const total = lines.map(lineNutrition).reduce(
    (sum, part) => ({
      calories: sum.calories + part.calories,
      protein: sum.protein + part.protein,
      carbs: sum.carbs + part.carbs,
      fat: sum.fat + part.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return {
    grams: round(lines.reduce((sum, line) => sum + lineGrams(line), 0)),
    total: {
      calories: round(total.calories),
      protein: round(total.protein),
      carbs: round(total.carbs),
      fat: round(total.fat),
    },
  };
}

export function toIngredientRequest(line: RecipeLine): CustomFoodIngredientDto {
  const { ingredient, amount } = line;
  return {
    food_name: ingredient.foodName,
    ...(ingredient.foodNameAr && { food_name_ar: ingredient.foodNameAr }),
    brand_name: ingredient.brandName,
    fdc_id: ingredient.fdcId !== null && ingredient.fdcId > 0 ? ingredient.fdcId : null,
    amount,
    unit: ingredient.unit,
    grams: round(lineGrams(line), 2),
    calories_per_100g: ingredient.per100g.calories,
    protein_per_100g: ingredient.per100g.protein,
    carbs_per_100g: ingredient.per100g.carbs,
    fat_per_100g: ingredient.per100g.fat,
  };
}
