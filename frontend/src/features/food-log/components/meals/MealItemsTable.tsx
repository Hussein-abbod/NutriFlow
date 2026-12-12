import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import type { FoodLogItemDto } from '@/types/api';
import { useFoodName } from '../../hooks/useFoodName';
import { formatQuantity } from '../../model/foodItem';
import { namesOf } from '../../model/foodName';
import { formatGrams, type MealTotals } from '../../model/mealTotals';
import { unitLabel } from '../../model/units';
import styles from './MealItemsTable.module.css';

const MACROS = [
  { key: 'protein', className: styles.protein },
  { key: 'carbs', className: styles.carbs },
  { key: 'fat', className: styles.fat },
] as const;

export interface MealItemsTableProps {
  mealLabel: string;
  items: readonly FoodLogItemDto[];
  totals: MealTotals;
  /** Change the amount of a food (pressing its name). */
  onEdit: (item: FoodLogItemDto) => void;
  onRemove: (item: FoodLogItemDto) => void;
}

/** "0.3 large", "1.5 cup", "200 g" (never rounded to "0 large"). */
function portionOf(item: FoodLogItemDto): string {
  const amount = item.quantity === null ? '' : formatQuantity(item.quantity);
  return `${amount} ${item.unit ? unitLabel(item.unit) : ''}`.trim();
}

/**
 * The foods of one meal with grams of protein, carbs and fat, and a total row. A food's name
 * opens the editor for its amount.
 */
export function MealItemsTable({
  mealLabel,
  items,
  totals,
  onEdit,
  onRemove,
}: MealItemsTableProps) {
  const { t } = useTranslation(['foodLog', 'common']);
  const foodName = useFoodName();
  return (
    <div className={styles.frame}>
      <table className={styles.table}>
        <caption className="visually-hidden">{t('meal.foodsCaption', { meal: mealLabel })}</caption>
        <colgroup>
          <col />
          {MACROS.map((macro) => (
            <col key={macro.key} className={styles.colGrams} />
          ))}
          <col className={styles.colKcal} />
          <col className={styles.colAction} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={styles.food}>
              {t('meal.food')}
            </th>
            {MACROS.map((macro) => (
              <th key={macro.key} scope="col" className={cn(styles.number, macro.className)}>
                <span aria-hidden="true">{t(`macroLetters.${macro.key}`)}</span>
                <span className="visually-hidden">
                  {t('amount.withUnit', {
                    nutrient: t(`common:nutrients.${macro.key}`),
                    unit: t('common:units.g'),
                  })}
                </span>
              </th>
            ))}
            <th scope="col" className={styles.number}>
              {t('common:units.kcal')}
            </th>
            <th scope="col">
              <span className="visually-hidden">{t('common:actions.remove')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const portion = portionOf(item);
            const name = foodName(namesOf(item));
            return (
              <tr key={item.id}>
                <th scope="row" className={styles.food}>
                  <button
                    type="button"
                    className={styles.edit}
                    aria-label={
                      portion
                        ? t('meal.editItemPortion', { name: name, portion })
                        : t('meal.editItem', { name: name })
                    }
                    onClick={() => onEdit(item)}
                  >
                    <span className={styles.name} title={name} dir="auto">
                      {name}
                    </span>
                    <span className={styles.portion}>
                      {portion}
                      <Icon name="edit" size={13} className={styles.editIcon} />
                    </span>
                  </button>
                </th>
                {MACROS.map((macro) => (
                  <td key={macro.key} className={styles.number}>
                    {formatGrams(item[macro.key])}
                  </td>
                ))}
                <td className={cn(styles.number, styles.kcal)}>{Math.round(item.calories ?? 0)}</td>
                <td className={styles.action}>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={t('meal.removeItem', { name: name })}
                    onClick={() => onRemove(item)}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={styles.food}>
              {t('meal.total')}
            </th>
            {MACROS.map((macro) => (
              <td key={macro.key} className={cn(styles.number, macro.className)}>
                {formatGrams(totals[macro.key])}
              </td>
            ))}
            <td className={styles.number}>{Math.round(totals.calories)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
