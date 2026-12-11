import { z } from 'zod';
import { CUSTOM_FOOD_LIMITS } from './limits';

/** A number typed in a text box: "12,5" is 12.5, empty is 0, anything else is NaN. */
export function parseAmount(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : Number(trimmed.replace(',', '.'));
}

/**
 * A number typed in a text box ("12,5" is read as 12.5). Left empty it is 0, unless it is
 * `required`. `positive` rejects 0 as well.
 */
export function amountField(
  max: number,
  message: string,
  { required = false, positive = false } = {},
) {
  return z
    .string()
    .trim()
    .refine((text) => !required || text.length > 0, message)
    .transform(parseAmount)
    .pipe(
      z
        .number({ error: message })
        .refine((value) => (positive ? value > 0 : value >= 0), message)
        .refine((value) => value <= max, message),
    );
}

/** The name of one of the user's foods or recipes. */
export const foodNameField = z
  .string()
  .trim()
  .min(1, 'Give your food a name.')
  .max(CUSTOM_FOOD_LIMITS.nameMax, `Keep the name under ${CUSTOM_FOOD_LIMITS.nameMax} characters.`);
