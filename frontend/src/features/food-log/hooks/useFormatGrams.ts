import { useTranslation } from 'react-i18next';
import { useIntlLocale } from '@/lib/i18n';

/** "62.9 g": grams to one decimal, written the way the current language writes numbers. */
export function useFormatGrams() {
  const { t } = useTranslation('common');
  const locale = useIntlLocale();
  return (value: number) =>
    `${(Math.round(value * 10) / 10).toLocaleString(locale)} ${t('units.g')}`;
}
