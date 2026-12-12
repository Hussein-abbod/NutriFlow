import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import { useFoodName } from '../../hooks/useFoodName';
import { formatQuantity, portionNutrition, type FoodItem } from '../../model/foodItem';
import styles from './SearchResultsList.module.css';

export interface SearchResultsListProps {
  results: readonly FoodItem[];
  /** Accessible name of the list (default: "Search results"). */
  label?: string;
  isSelected: (item: FoodItem) => boolean;
  /** Pick the food, or put it back when it is already picked. */
  onToggle: (item: FoodItem) => void;
  /** Shows an edit button on every card (the user's own foods). */
  onEdit?: (item: FoodItem) => void;
  className?: string;
}

/** "brand · 140 kcal / 85 g": the brand, unit and amount come from the food database. */
function describe(item: FoodItem, kcal: string): string {
  const calories = `${Math.round(portionNutrition(item).calories)} ${kcal} / ${formatQuantity(item.quantity)} ${item.unit}`;
  return item.brandName ? `${item.brandName} · ${calories}` : calories;
}

/**
 * Food cards of the Add Food tabs: icon, name (+ Verified badge), "brand · kcal / portion" and a
 * pick button. A picked card is outlined and its button shows a check; pressing it again un-picks.
 */
export function SearchResultsList({
  results,
  label,
  isSelected,
  onToggle,
  onEdit,
  className,
}: SearchResultsListProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const foodName = useFoodName();
  const kcal = t('common:units.kcal');
  return (
    <ul className={cn(styles.list, className)} aria-label={label ?? t('results.label')}>
      {results.map((item) => {
        const selected = isSelected(item);
        return (
          <li key={item.key} className={cn(styles.card, selected && styles.selected)}>
            <span className={styles.badge} aria-hidden="true">
              <Icon name="restaurant" />
            </span>
            <div className={styles.text}>
              <div className={styles.nameRow}>
                {item.isVerified && (
                  <Icon
                    name="verified"
                    size={16}
                    label={t('results.verified')}
                    className={styles.verifiedIcon}
                  />
                )}
                <p className={styles.name} dir="auto">
                  {foodName(item)}
                </p>
              </div>
              <p className={styles.detail} dir="auto">
                {describe(item, kcal)}
              </p>
            </div>
            {onEdit && (
              <button
                type="button"
                className={styles.edit}
                aria-label={t('results.edit', { name: foodName(item) })}
                onClick={() => onEdit(item)}
              >
                <Icon name="edit" size={20} />
              </button>
            )}
            <button
              type="button"
              className={styles.add}
              aria-label={t('results.add', { name: foodName(item) })}
              aria-pressed={selected}
              onClick={() => onToggle(item)}
            >
              <Icon name={selected ? 'check' : 'add'} size={20} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
