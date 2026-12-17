import type { FoodItemAmountDto, FoodItemResultDto, FoodItemSubmitDto } from '@/types/api';

/** Nutrients per 100 g, as returned by the backend lookups. */
export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
}

/** One verified portion conversion (exact grams per 1 unit) from the food catalog. */
export interface FoodPortion {
  unit: string;
  gramWeight: number;
}

/** A food being logged: per-100 g values + chosen portion + optional verified portions. */
export interface FoodItem {
  /** Client-only key; the same food can be added twice. */
  key: string;
  fdcId: number | null;
  foodName: string;
  /** Arabic name, shown instead of `foodName` in Arabic (see `useFoodName`). */
  foodNameAr?: string;
  brandName: string | null;
  quantity: number;
  unit: string;
  isVerified?: boolean;
  isLiquid?: boolean;
  portions?: readonly FoodPortion[];
  per100g: Nutrients;
}

export interface PortionNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

let nextKey = 0;
const newKey = () => `food-${Date.now().toString(36)}-${(nextKey++).toString(36)}`;

export function fromFoodResult(result: FoodItemResultDto): FoodItem {
  const defaultUnit = result.serving_unit ?? (result.is_liquid ? 'ml' : 'g');
  const defaultQty = result.serving_size ?? (result.is_liquid ? 240 : 100);
  const portions = (result.portions ?? []).map((p) => ({
    unit: p.unit,
    gramWeight: p.gram_weight,
  }));
  return {
    key: newKey(),
    fdcId: result.fdc_id,
    foodName: result.food_name || 'Unknown',
    ...(result.food_name_ar && { foodNameAr: result.food_name_ar }),
    brandName: result.brand_name,
    quantity: defaultQty,
    unit: defaultUnit,
    ...(result.is_verified !== undefined && { isVerified: result.is_verified }),
    ...(result.is_liquid !== undefined && { isLiquid: result.is_liquid }),
    ...(portions.length > 0 && { portions }),
    per100g: {
      calories: result.calories,
      protein: result.protein,
      carbs: result.carbs,
      fat: result.fat,
      fiber: result.fiber,
      sugar: result.sugar,
      sodium: result.sodium,
    },
  };
}

/** A second copy of a food (e.g. added twice from the search results). */
export const duplicateItem = (item: FoodItem): FoodItem => ({ ...item, key: newKey() });

/** Which food this is, whatever the amount: a picked food stays "the same" after edits. */
export const foodIdentity = (item: Pick<FoodItem, 'fdcId' | 'foodName' | 'brandName'>): string =>
  [item.fdcId ?? '', item.foodName.toLowerCase(), (item.brandName ?? '').toLowerCase()].join('|');

const GRAMS_PER_UNIT: Readonly<Record<string, number>> = {
  g: 1,
  gram: 1,
  grams: 1,
  grm: 1,
  oz: 28.3495,
  ounce: 28.3495,
  ounces: 28.3495,
  unz: 28.3495,
  lb: 453.592,
  lbs: 453.592,
  pound: 453.592,
  pounds: 453.592,
  kg: 1000,
  ml: 1,
  mlt: 1,
  l: 1000,
  liter: 1000,
  liters: 1000,
  litre: 1000,
  litres: 1000,
  'fl oz': 29.5735,
  // Without the shell, as USDA weighs them and as they are eaten.
  'small egg': 38,
  'medium egg': 44,
  'large egg': 50,
  egg: 50,
  eggs: 50,
  bowl: 250,
  slice: 30,
  slices: 30,
  piece: 80,
  pieces: 80,
  small: 80,
  medium: 130,
  large: 200,
};

/**
 * Convert a chosen portion into grams.
 * Uses the food's verified `portions` from the catalog first (including liquid density for
 * `ml` / `L`), then falls back to standard unit weights.
 */
export function quantityInGrams(
  quantity: number,
  unit: string,
  portions?: readonly FoodPortion[],
): number {
  const normalized = unit.toLowerCase().trim();
  if (portions && portions.length > 0) {
    const matched = portions.find((p) => p.unit.toLowerCase().trim() === normalized);
    if (matched !== undefined) return quantity * matched.gramWeight;
    if (normalized === 'l' || normalized === 'liter' || normalized === 'litre') {
      const mlPortion = portions.find((p) => p.unit.toLowerCase().trim() === 'ml');
      if (mlPortion !== undefined) return quantity * 1000 * mlPortion.gramWeight;
    }
  }
  const exact = GRAMS_PER_UNIT[normalized];
  if (exact !== undefined) return quantity * exact;
  if (normalized.includes('cup')) return quantity * 240;
  if (normalized.includes('tbsp') || normalized.includes('tablespoon')) return quantity * 15;
  if (normalized.includes('tsp') || normalized.includes('teaspoon')) return quantity * 5;
  return quantity;
}

const roundOne = (value: number) => Math.round(value * 10) / 10;

function scaled(item: FoodItem, nutrient: keyof Nutrients): number {
  return roundOne(
    (item.per100g[nutrient] * quantityInGrams(item.quantity, item.unit, item.portions)) / 100,
  );
}

export function portionNutrition(item: FoodItem): PortionNutrition {
  return {
    calories: scaled(item, 'calories'),
    protein: scaled(item, 'protein'),
    carbs: scaled(item, 'carbs'),
    fat: scaled(item, 'fat'),
  };
}

export function totalNutrition(items: readonly FoodItem[]): PortionNutrition {
  return items.map(portionNutrition).reduce(
    (total, portion) => ({
      calories: total.calories + portion.calories,
      protein: total.protein + portion.protein,
      carbs: total.carbs + portion.carbs,
      fat: total.fat + portion.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

const includesAny = (text: string, words: readonly string[]) =>
  words.some((word) => text.includes(word));

/**
 * Units offered in the portion editor.
 * Every food always includes `g`; liquids default to `ml` / `L` / `cup` + `g`;
 * verified DB portions (`large egg`, `slice`, `cup`, `serving`, etc.) appear first.
 */
export function availableUnits(
  item: Pick<FoodItem, 'foodName' | 'unit'> & Partial<Pick<FoodItem, 'isLiquid' | 'portions'>>,
): string[] {
  const verifiedUnits = (item.portions ?? []).map((p) => p.unit);
  let units: string[];

  if (verifiedUnits.length > 0) {
    units = item.isLiquid
      ? ['ml', 'L', ...verifiedUnits, 'g', 'fl oz']
      : ['g', ...verifiedUnits, 'oz'];
  } else {
    const name = item.foodName.toLowerCase();
    if (name.includes('egg')) units = ['large egg', 'medium egg', 'small egg', 'g', 'oz'];
    else if (item.isLiquid || includesAny(name, ['milk', 'juice', 'water', 'oil', 'sauce']))
      units = ['cup', 'fl oz', 'ml', 'L', 'tbsp', 'tsp', 'g'];
    else if (includesAny(name, ['rice', 'oat', 'cereal', 'pasta']))
      units = ['cup', 'bowl', 'g', 'oz'];
    else if (includesAny(name, ['bread', 'toast', 'cake', 'pizza'])) units = ['slice', 'g', 'oz'];
    else if (includesAny(name, ['meat', 'chicken', 'beef', 'fish', 'steak']))
      units = ['g', 'oz', 'lb', 'piece'];
    else
      units = [
        'g',
        'oz',
        'lb',
        'ml',
        'L',
        'cup',
        'tbsp',
        'tsp',
        'piece',
        'small',
        'medium',
        'large',
        'slice',
      ];
  }

  const unique = Array.from(new Set(units));
  return unique.includes(item.unit) ? unique : [...unique, item.unit];
}

/** Stepper step: 10 for g / ml, 0.5 for L, 1 for every other unit. */
export function quantityStep(unit: string): number {
  const normalized = unit.toLowerCase();
  if (normalized === 'g' || normalized === 'ml') return 10;
  if (normalized === 'l' || normalized === 'liter' || normalized === 'litre') return 0.5;
  return 1;
}

export const withPortion = (item: FoodItem, quantity: number, unit = item.unit): FoodItem => ({
  ...item,
  quantity: Math.round(quantity * 100) / 100,
  unit,
});

/** `1` → "1", `1.5` → "1.5", float noise like `38.349999` → "38.35". */
export function formatQuantity(quantity: number): string {
  return String(Math.round(quantity * 100) / 100);
}

/** The chosen amount, its weight and the nutrients it gives (what the server stores). */
export function itemAmount(item: FoodItem): FoodItemAmountDto {
  const grams = quantityInGrams(item.quantity, item.unit, item.portions);
  return {
    quantity: item.quantity,
    unit: item.unit,
    grams: Math.round(grams * 100) / 100,
    ...portionNutrition(item),
    fiber: scaled(item, 'fiber'),
    sodium: scaled(item, 'sodium'),
    sugar: scaled(item, 'sugar'),
  };
}

export function toSubmitItem(item: FoodItem): FoodItemSubmitDto {
  return {
    food_name: item.foodName,
    ...(item.foodNameAr && { food_name_ar: item.foodNameAr }),
    brand_name: item.brandName,
    ...itemAmount(item),
    ...(item.portions && {
      portions: item.portions.map((p) => ({ unit: p.unit, gram_weight: p.gramWeight })),
    }),
    ...(item.isLiquid !== undefined && { is_liquid: item.isLiquid }),
    ...(item.fdcId !== null && { nutritionix_food_id: String(item.fdcId) }),
  };
}
