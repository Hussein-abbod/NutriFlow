import { intlLocaleOf } from './languages';
import { useLanguageStore } from './languageStore';

/** The Intl locale of the current language; components re-render when it changes. */
export function useIntlLocale(): string {
  return intlLocaleOf(useLanguageStore((state) => state.language));
}
