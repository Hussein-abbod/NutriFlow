import { FOOD_LIMITS, quantityInGrams, withPortion, type FoodItem } from '@/features/food-log';

const MEASURED_UNITS = new Set(['g', 'ml']);

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** Calories as a whole number with thousands separators: 1234.6 → "1,235". */
export const formatCalories = (calories: number) => wholeNumber.format(calories);

/** Grams with at most one decimal: 24.299999 → "24.3", 1240.5 → "1,240.5". */
export const formatGrams = (grams: number) => oneDecimal.format(grams);

/** Small amounts keep a decimal (7.5 g), larger ones are whole (240 ml). */
const formatAmount = (amount: number) =>
  amount < 10 ? oneDecimal.format(amount) : wholeNumber.format(amount);

const isMeasured = (unit: string) => MEASURED_UNITS.has(unit.toLowerCase().trim());

/**
 * What a counted portion weighs, shown next to it: "2 large egg" → "100 g", "1 cup" of milk
 * → "240 ml" (drinks in ml through their density). Null when the amount is already in g / ml.
 */
export function portionAmount(item: FoodItem): string | null {
  if (isMeasured(item.unit)) return null;
  const grams = quantityInGrams(item.quantity, item.unit, item.portions);
  if (!item.isLiquid) return `${formatAmount(grams)} g`;
  const density = item.portions?.find((portion) => portion.unit.toLowerCase() === 'ml');
  return `${formatAmount(density ? grams / density.gramWeight : grams)} ml`;
}

/**
 * The same portion in another unit, so the calories do not jump: 2 large egg (100 g) → 100 g,
 * 100 g → 2 large egg. Grams and millilitres are whole numbers.
 */
export function withUnit(item: FoodItem, unit: string): FoodItem {
  const grams = quantityInGrams(item.quantity, item.unit, item.portions);
  const gramsPerUnit = quantityInGrams(1, unit, item.portions);
  const converted = gramsPerUnit > 0 ? grams / gramsPerUnit : item.quantity;
  const rounded = isMeasured(unit) ? Math.round(converted) : converted;
  return withPortion(item, Math.max(FOOD_LIMITS.quantityMin, rounded), unit);
}
