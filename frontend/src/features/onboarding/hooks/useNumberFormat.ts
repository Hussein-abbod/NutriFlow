import { useMemo } from 'react';
import { useIntlLocale } from '@/lib/i18n';

/** Number formatters of the current language (Arabic keeps Western digits). */
export function useNumberFormat() {
  const locale = useIntlLocale();
  return useMemo(() => {
    const oneDecimal = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
      useGrouping: false,
    });
    const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    return {
      /** Height / weight readouts, written like the text field: 170 → "170.0". */
      oneDecimal: (value: number) => oneDecimal.format(value),
      /** Calories and grams: 1651.4 → "1,651". */
      whole: (value: number) => whole.format(value),
    };
  }, [locale]);
}
