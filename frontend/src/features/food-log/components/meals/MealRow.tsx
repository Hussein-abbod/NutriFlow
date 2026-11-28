import { useId, type ReactNode } from 'react';
import { Icon } from '@/components';
import type { FoodLogDto, FoodLogItemDto } from '@/types/api';
import { formatGrams, mealTotals } from '../../model/mealTotals';
import type { MealConfig } from '../../model/meals';
import { MealItemsTable } from './MealItemsTable';
import { MealProgressIcon } from './MealProgressIcon';
import styles from './MealRow.module.css';

export interface MealRowProps {
  meal: MealConfig;
  calorieTarget: number;
  logs: readonly FoodLogDto[];
  expanded: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onEdit: (item: FoodLogItemDto) => void;
  onRemove: (item: FoodLogItemDto) => void;
}

/**
 * One meal on a single line (ring, name, macro summary, kcal / target). A meal with food
 * opens into a table of its foods; an empty meal has a "+" to log it.
 */
export function MealRow({
  meal,
  calorieTarget,
  logs,
  expanded,
  onToggle,
  onAdd,
  onEdit,
  onRemove,
}: MealRowProps) {
  const nameId = useId();
  const panelId = useId();
  const items = logs.flatMap((log) => log.items);
  const totals = mealTotals(logs);
  const hasItems = items.length > 0;
  const over = totals.calories > calorieTarget;
  const lowerLabel = meal.label.toLowerCase();
  const itemCount = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
  // Open: the table has the totals. Folded: the macros fit on the line.
  const summary = !hasItems
    ? 'Nothing logged yet'
    : expanded
      ? itemCount
      : `P ${formatGrams(totals.protein)} · C ${formatGrams(totals.carbs)} · F ${formatGrams(totals.fat)}`;

  const header: ReactNode = (
    <>
      <MealProgressIcon
        icon={meal.icon}
        progress={calorieTarget > 0 ? totals.calories / calorieTarget : 0}
        over={over}
      />
      <span className={styles.text}>
        <span id={nameId} className={styles.name}>
          {meal.label}
        </span>
        <span className={styles.summary}>{summary}</span>
      </span>
      <span className={styles.calories} data-over={over || undefined}>
        <span className={styles.eaten}>{Math.round(totals.calories)}</span> /{' '}
        {Math.round(calorieTarget)} kcal
      </span>
    </>
  );

  return (
    <section className={styles.row} data-meal={meal.type} aria-labelledby={nameId}>
      <div className={styles.headerRow}>
        {/* Named by the meal alone; the line's kcal and summary stay in the button text. */}
        <h2 className={styles.heading} aria-labelledby={nameId}>
          {hasItems ? (
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={onToggle}
            >
              {header}
              <Icon name="expandMore" size={20} className={styles.chevron} />
            </button>
          ) : (
            <span className={styles.toggle}>{header}</span>
          )}
        </h2>
        {!hasItems && (
          <button
            type="button"
            className={styles.quickAdd}
            aria-label={`Log your ${lowerLabel}`}
            onClick={onAdd}
          >
            <Icon name="add" size={22} />
          </button>
        )}
      </div>

      {hasItems && expanded && (
        <div id={panelId} className={styles.panel}>
          <MealItemsTable
            mealLabel={meal.label}
            items={items}
            totals={totals}
            onEdit={onEdit}
            onRemove={onRemove}
          />
          <button type="button" className={styles.addFood} onClick={onAdd}>
            <Icon name="addCircle" size={18} />
            Add food to {lowerLabel}
          </button>
        </div>
      )}
    </section>
  );
}
