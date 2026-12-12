import type { TOptions } from 'i18next';
import { z } from 'zod';
import { currentLanguage, i18n, intlLocaleOf, translated, type TranslationKey } from '@/lib/i18n';
import { CUSTOM_FOOD_LIMITS } from './limits';

/** A limit written the way the current language writes numbers ("5,000"). */
export const formatLimit = (value: number) => value.toLocaleString(intlLocaleOf(currentLanguage()));

/**
 * A zod error that names a limit, translated and formatted when the form is validated (not
 * when the schema loads), so it follows a language change.
 */
export function limitError(key: TranslationKey, limits: Record<string, number>) {
  return () => {
    const options: TOptions = Object.fromEntries(
      Object.entries(limits).map(([name, value]) => [name, formatLimit(value)]),
    );
    return i18n.t(key, options);
  };
}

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
  message: () => string,
  { required = false, positive = false } = {},
) {
  return z
    .string()
    .trim()
    .refine((text) => !required || text.length > 0, { error: message })
    .transform(parseAmount)
    .pipe(
      z
        .number({ error: message })
        .refine((value) => (positive ? value > 0 : value >= 0), { error: message })
        .refine((value) => value <= max, { error: message }),
    );
}

/** The name of one of the user's foods or recipes. */
export const foodNameField = z
  .string()
  .trim()
  .min(1, translated('addFood:errors.nameRequired'))
  .max(CUSTOM_FOOD_LIMITS.nameMax, {
    error: limitError('addFood:errors.nameTooLong', { max: CUSTOM_FOOD_LIMITS.nameMax }),
  });
