import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import { formatQuantity, portionNutrition, type FoodItem } from '../../model/foodItem';
import styles from './SearchResultsList.module.css';

export interface SearchResultsListProps {
  results: readonly FoodItem[];
  isSelected: (item: FoodItem) => boolean;
  /** Pick the food, or put it back when it is already picked. */
  onToggle: (item: FoodItem) => void;
}

function describe(item: FoodItem): string {
  const calories = `${Math.round(portionNutrition(item).calories)} kcal / ${formatQuantity(item.quantity)} ${item.unit}`;
  return item.brandName ? `${item.brandName} · ${calories}` : calories;
}

/**
 * Result cards of TextFoodScreen: icon, name (+ Verified badge), "brand · kcal / portion" and a
 * pick button. A picked card is outlined and its button shows a check; pressing it again un-picks.
 */
export function SearchResultsList({ results, isSelected, onToggle }: SearchResultsListProps) {
  return (
    <ul className={styles.list} aria-label="Search results">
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
