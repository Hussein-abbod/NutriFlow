import type { ParseKeys, TOptions } from 'i18next';
import { i18n } from './i18n';
import type { NAMESPACES } from './resources';

/** Any key: `common` keys as they are, the others with their namespace (`auth:errors.email`). */
export type TranslationKey = ParseKeys<typeof NAMESPACES>;

/**
 * A zod error that is translated when the form is validated, not when the schema module
 * loads, so it follows a language change: `z.string().min(1, translated('auth:errors.email'))`.
 */
export function translated(key: TranslationKey, options: TOptions = {}) {
  return { error: () => i18n.t(key, options) };
}
