import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import type { IconName } from '@/components/Icon/icons';
import { useCountUp } from '@/hooks/useCountUp';
import type { PortionNutrition } from '../../model/foodItem';
import styles from './ConfirmSummaryCard.module.css';

const MACROS: readonly { key: 'protein' | 'carbs' | 'fat'; icon: IconName }[] = [
  { key: 'protein', icon: 'fitnessCenter' },
  { key: 'carbs', icon: 'grain' },
  { key: 'fat', icon: 'waterDrop' },
];

/** One decimal below 1 g ("0.4"), whole grams above. */
function roundMacroGrams(value: number): number {
  return value > 0 && value < 1 ? Math.round(value * 10) / 10 : Math.round(value);
}

/** Gradient "Total Nutrition" card: kcal counting up (900 ms) and the three macros. */
export function ConfirmSummaryCard({ totals }: { totals: PortionNutrition }) {
  const { t } = useTranslation(['foodLog', 'common']);
  const calories = useCountUp(totals.calories, 900);
  return (
    <section className={styles.card} aria-labelledby="total-nutrition">
      <h2 id="total-nutrition" className={styles.label}>
        {t('confirm.totalNutrition')}
      </h2>
      <p className={styles.calories}>
        <span aria-hidden="true">{t('amount.kcal', { value: calories })}</span>
        <span className="visually-hidden">
          {t('amount.kcal', { value: Math.round(totals.calories) })}
        </span>
      </p>
      <dl className={styles.macros}>
        {MACROS.map(({ key, icon }) => (
          <div key={key} className={styles.macro}>
            <dt className={styles.macroLabel}>{t(`common:nutrients.${key}`)}</dt>
            <dd className={styles.macroValue}>
              {t('amount.grams', { value: roundMacroGrams(totals[key]) })}
            </dd>
            <Icon name={icon} size={16} className={styles.macroIcon} />
          </div>
        ))}
      </dl>
    </section>
  );
}
