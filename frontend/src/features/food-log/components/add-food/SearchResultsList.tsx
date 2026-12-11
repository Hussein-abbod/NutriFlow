import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import { formatQuantity, portionNutrition, type FoodItem } from '../../model/foodItem';
import styles from './SearchResultsList.module.css';

export interface SearchResultsListProps {
  results: readonly FoodItem[];
  /** Accessible name of the list. */
  label?: string;
  isSelected: (item: FoodItem) => boolean;
  /** Pick the food, or put it back when it is already picked. */
  onToggle: (item: FoodItem) => void;
  /** Shows an edit button on every card (the user's own foods). */
  onEdit?: (item: FoodItem) => void;
  className?: string;
}

function describe(item: FoodItem): string {
  const calories = `${Math.round(portionNutrition(item).calories)} kcal / ${formatQuantity(item.quantity)} ${item.unit}`;
  return item.brandName ? `${item.brandName} · ${calories}` : calories;
}

/**
 * Food cards of the Add Food tabs: icon, name (+ Verified badge), "brand · kcal / portion" and a
 * pick button. A picked card is outlined and its button shows a check; pressing it again un-picks.
 */
export function SearchResultsList({
  results,
  label = 'Search results',
  isSelected,
  onToggle,
  onEdit,
  className,
}: SearchResultsListProps) {
  return (
    <ul className={cn(styles.list, className)} aria-label={label}>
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
                    label="Verified"
                    className={styles.verifiedIcon}
                  />
                )}
                <p className={styles.name}>{item.foodName}</p>
              </div>
              <p className={styles.detail}>{describe(item)}</p>
            </div>
            {onEdit && (
              <button
                type="button"
                className={styles.edit}
                aria-label={`Edit ${item.foodName}`}
                onClick={() => onEdit(item)}
              >
                <Icon name="edit" size={20} />
              </button>
            )}
            <button
              type="button"
              className={styles.add}
              aria-label={`Add ${item.foodName}`}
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
