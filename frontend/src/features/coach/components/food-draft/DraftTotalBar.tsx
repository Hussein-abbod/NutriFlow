import { useTranslation } from 'react-i18next';
import { Button } from '@/components';
import type { PortionNutrition } from '@/features/food-log';
import { cn } from '@/lib/utils/cn';
import { formatCalories, formatGrams } from '../../utils/foodDraft';
import styles from './DraftTotalBar.module.css';

export interface DraftTotalBarProps {
  totals: PortionNutrition;
  itemCount: number;
  canAdd: boolean;
  adding: boolean;
  onAdd: () => void;
  /** Id of the hint that explains why "Add" is disabled. */
  describedBy?: string;
}

const MACROS = [
  { key: 'protein', dot: styles.protein },
  { key: 'carbs', dot: styles.carbs },
  { key: 'fat', dot: styles.fat },
] as const;

/** Colour-coded macros on top; the total and "Add N items" below. Wraps when numbers are long. */
export function DraftTotalBar({
  totals,
  itemCount,
  canAdd,
  adding,
  onAdd,
  describedBy,
}: DraftTotalBarProps) {
  const { t } = useTranslation(['coach', 'common']);
  return (
    <div className={styles.bar}>
      <ul className={styles.macros} aria-label={t('draft.macros')}>
        {MACROS.map((macro) => (
          <li key={macro.key} className={styles.macro}>
            <span className={cn(styles.dot, macro.dot)} aria-hidden="true" />
            <span aria-hidden="true">{t(`draft.short.${macro.key}`)}</span>
            <span className="visually-hidden">{t(`common:nutrients.${macro.key}`)}</span>
            {` ${formatGrams(totals[macro.key])} ${t('common:units.g')}`}
          </li>
        ))}
      </ul>
      <div className={styles.footer}>
        <p className={styles.total}>
          <span className={styles.calories}>{formatCalories(totals.calories)}</span>
          {` ${t('common:units.kcal')}`}
        </p>
        <Button
          className={styles.add}
          onClick={onAdd}
          disabled={!canAdd}
          loading={adding}
          loadingLabel={t('draft.adding')}
          aria-describedby={describedBy}
        >
          {t('draft.add', { count: itemCount })}
        </Button>
      </div>
    </div>
  );
}
