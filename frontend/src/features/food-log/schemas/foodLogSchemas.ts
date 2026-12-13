import { z } from 'zod';
import { translated } from '@/lib/i18n';
import { isIsoDay } from '../model/dates';
import { quantityInGrams, type FoodPortion } from '../model/foodItem';
import { MEAL_TYPES } from '../model/meals';
import { limitError } from './foodFields';
import { FOOD_LIMITS, IMAGE_LIMITS } from './limits';

/** Add Food, Search tab: the text box above the results. */
export const textSearchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, translated('foodLog:errors.searchRequired'))
    .max(FOOD_LIMITS.textQueryMax, {
      error: limitError('foodLog:errors.searchTooLong', { max: FOOD_LIMITS.textQueryMax }),
    }),
});
export type TextSearchForm = z.input<typeof textSearchSchema>;

/** Manual barcode entry; spaces and dashes people type from the label are ignored. */
export const barcodeSchema = z.object({
  barcode: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(FOOD_LIMITS.barcodePattern, translated('foodLog:errors.barcode'))),
});
export type BarcodeForm = z.input<typeof barcodeSchema>;

const QUANTITY_MESSAGE = {
  error: limitError('foodLog:errors.quantity', {
    min: FOOD_LIMITS.quantityMin,
    max: FOOD_LIMITS.quantityMax,
  }),
};

/** Edit sheet: quantity + unit (one of the units offered for the food). */
export function portionSchema(units: readonly string[], portions?: readonly FoodPortion[]) {
  return z
    .object({
      quantity: z.string().trim().min(1, QUANTITY_MESSAGE).pipe(
        z.coerce
          .number<string>(QUANTITY_MESSAGE)
          // Portions are stored with 2 decimals, so anything below 0.01 would become 0.
          .min(FOOD_LIMITS.quantityMin, QUANTITY_MESSAGE)
          .max(FOOD_LIMITS.quantityMax, QUANTITY_MESSAGE),
      ),
      unit: z.string().refine((unit) => units.includes(unit), translated('foodLog:errors.unit')),
    })
    .refine(
      ({ quantity, unit }) =>
        quantityInGrams(quantity, unit, portions) <= FOOD_LIMITS.portionGramsMax,
      {
        error: limitError('foodLog:errors.portionTooLarge', {
          max: FOOD_LIMITS.portionGramsMax / 1000,
        }),
        path: ['quantity'],
      },
    );
}
export type PortionForm = z.input<ReturnType<typeof portionSchema>>;

const MAX_SOURCE_MB = IMAGE_LIMITS.maxSourceBytes / (1024 * 1024);
const acceptedTypes: readonly string[] = IMAGE_LIMITS.acceptedTypes;

/** A photo picked from the camera or the gallery, checked before it is read. */
export const imageFileSchema = z
  .instanceof(File, translated('foodLog:errors.photoRequired'))
  .refine((file) => acceptedTypes.includes(file.type), translated('foodLog:errors.photoType'))
  .refine((file) => file.size > 0, translated('foodLog:errors.fileEmpty'))
  .refine((file) => file.size <= IMAGE_LIMITS.maxSourceBytes, {
    error: limitError('foodLog:errors.photoTooLarge', { max: MAX_SOURCE_MB }),
  });

/** `?meal=…&date=…` of the add-food pages (anything else sends the user back to the log). */
export const addFoodParamsSchema = z.object({
  meal: z.enum(MEAL_TYPES),
  date: z.string().refine(isIsoDay),
});

const nutrient = z.number().finite().min(0);

const foodPortionSchema = z.object({
  unit: z.string().min(1).max(50),
  gramWeight: z.number().finite().gt(0),
});

const foodItemSchema = z.object({
  key: z.string().min(1),
  fdcId: z.number().int().nullable(),
  foodName: z.string().min(1).max(255),
  foodNameAr: z.string().min(1).max(512).optional(),
  brandName: z.string().max(255).nullable(),
  quantity: z.number().min(FOOD_LIMITS.quantityMin).max(FOOD_LIMITS.quantityMax),
  unit: z.string().min(1).max(50),
  isVerified: z.boolean().optional(),
  isLiquid: z.boolean().optional(),
  portions: z.array(foodPortionSchema).readonly().optional(),
  per100g: z.object({
    calories: nutrient,
    protein: nutrient,
    carbs: nutrient,
    fat: nutrient,
    fiber: nutrient,
    sugar: nutrient,
    sodium: nutrient,
  }),
});

/** Router state handed to the confirm page (history state, so it is validated on read). */
export const confirmStateSchema = z.object({
  items: z.array(foodItemSchema).min(1).max(FOOD_LIMITS.maxItemsPerLog),
  method: z.enum(['text', 'barcode', 'image']),
  /** History entries back to the food log (2 when opened from it, 0 after a deep link). */
  returnSteps: z.number().int().min(0).max(2),
});
export type ConfirmState = z.infer<typeof confirmStateSchema>;
