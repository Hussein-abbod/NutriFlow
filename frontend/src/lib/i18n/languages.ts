export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

export function directionOf(language: Language): 'ltr' | 'rtl' {
  return language === 'ar' ? 'rtl' : 'ltr';
}

/**
 * The locale for Intl formatters. Arabic keeps Western digits (1, 2, 3), which match the
 * number inputs and the nutrition labels users read every day.
 */
export function intlLocaleOf(language: Language): string {
  return language === 'ar' ? 'ar-u-nu-latn' : 'en-US';
}

/** The browser's preferred language when it is one we support, else English. */
export function browserLanguage(): Language {
  const preferred = typeof navigator === 'undefined' ? [] : navigator.languages;
  const match = preferred
    .map((tag) => tag.toLowerCase().split('-')[0])
    .find((code) => isLanguage(code));
  return isLanguage(match) ? match : DEFAULT_LANGUAGE;
}
