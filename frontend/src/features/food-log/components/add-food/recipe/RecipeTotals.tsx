import { useTranslation } from 'react-i18next';
import { useIntlLocale } from '@/lib/i18n';
import { useFormatGrams } from '../../../hooks/useFormatGrams';
import type { RecipeTotals as Totals } from '../../../model/recipe';
import styles from './RecipeTotals.module.css';

export interface RecipeTotalsProps {
  totals: Totals;
}

/** What the whole recipe gives: its weight, calories and macros. */
export function RecipeTotals({ totals }: RecipeTotalsProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const locale = useIntlLocale();
  const { total } = totals;
  const grams = useFormatGrams();
  const stats = [
    {
      key: 'calories',
      label: t('common:units.kcal'),
      value: Math.round(total.calories).toLocaleString(locale),
    },
    { key: 'protein', label: t('common:nutrients.protein'), value: grams(total.protein) },
    { key: 'carbs', label: t('common:nutrients.carbs'), value: grams(total.carbs) },
    { key: 'fat', label: t('common:nutrients.fat'), value: grams(total.fat) },
  ] as const;

  return (
    <section className={styles.card} aria-label={t('recipe.totals')} aria-live="polite">
      <div className={styles.header}>
        <h3 className={styles.title}>{t('recipe.totals')}</h3>
        <span className={styles.weight}>{grams(totals.grams)}</span>
      </div>
      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.key} className={styles.stat} data-nutrient={stat.key}>
            <dt className={styles.label}>{stat.label}</dt>
            <dd className={styles.value}>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
