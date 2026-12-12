import { z } from 'zod';
import { i18n, type TranslationKey } from '@/lib/i18n';

interface NumberFieldOptions {
  min: number;
  max: number;
  /** One friendly message for empty, non-numeric and out-of-range input; gets `{{min}}`/`{{max}}`. */
  messageKey: TranslationKey;
  integer?: boolean;
}

/**
 * A text input that must hold a number in `[min, max]`; outputs the number. The message is
 * translated when the form is validated, so it follows a language change.
 */
export function numberField({ min, max, messageKey, integer = false }: NumberFieldOptions) {
  const error = () => i18n.t(messageKey, { min, max });
  const number = z.number({ error }).min(min, { error }).max(max, { error });
  return z
    .string()
    .trim()
    .min(1, { error })
    .pipe(z.coerce.number<string>({ error }).pipe(integer ? number.int({ error }) : number));
}

/** Parse a numeric text field without validating it (NaN when it is not a number). */
export const parseNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));
