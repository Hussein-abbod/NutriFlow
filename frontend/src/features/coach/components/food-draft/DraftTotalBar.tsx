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
  { key: 'protein', short: 'P', label: 'Protein', dot: styles.protein },
  { key: 'carbs', short: 'C', label: 'Carbs', dot: styles.carbs },
  { key: 'fat', short: 'F', label: 'Fat', dot: styles.fat },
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
  return (
    <div className={styles.bar}>
      <ul className={styles.macros} aria-label="Macros">
        {MACROS.map((macro) => (
          <li key={macro.key} className={styles.macro}>
            <span className={cn(styles.dot, macro.dot)} aria-hidden="true" />
            <span aria-hidden="true">{macro.short}</span>
            <span className="visually-hidden">{macro.label}</span> {formatGrams(totals[macro.key])}{' '}
            g
          </li>
        ))}
      </ul>
      <div className={styles.footer}>
        <p className={styles.total}>
          <span className={styles.calories}>{formatCalories(totals.calories)}</span> kcal
        </p>
        <Button
          className={styles.add}
          onClick={onAdd}
          disabled={!canAdd}
          loading={adding}
          loadingLabel="Adding food"
          aria-describedby={describedBy}
        >
          {itemCount === 1 ? 'Add 1 item' : `Add ${itemCount} items`}
        </Button>
      </div>
    </div>
  );
}
