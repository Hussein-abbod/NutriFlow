import { useTranslation } from 'react-i18next';
import { Button, Icon } from '@/components';
import { useFoodName } from '../../hooks/useFoodName';
import { portionNutrition, type FoodItem } from '../../model/foodItem';
import { QuantityStepper } from '../QuantityStepper';
import styles from './IdentifiedFoodsList.module.css';

export interface IdentifiedFoodsListProps {
  items: readonly FoodItem[];
  onQuantityChange: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  onReview: () => void;
}

/** `_FoodItemsList`: each food the AI found with a stepper and kcal, then Review & Confirm. */
export function IdentifiedFoodsList({
  items,
  onQuantityChange,
  onRemove,
  onReview,
}: IdentifiedFoodsListProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const foodName = useFoodName();
  return (
    <div className={styles.wrapper}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key} className={styles.card}>
            <div className={styles.titleRow}>
              <p className={styles.name} dir="auto">
                {foodName(item)}
              </p>
              <button
                type="button"
                className={styles.remove}
                aria-label={t('results.remove', { name: foodName(item) })}
                onClick={() => onRemove(item.key)}
              >
                <Icon name="deleteOutline" size={20} />
              </button>
            </div>
            {item.brandName && (
              <p className={styles.brand} dir="auto">
                {item.brandName}
              </p>
            )}
            <div className={styles.portionRow}>
              <QuantityStepper
                foodName={foodName(item)}
                quantity={item.quantity}
                unit={item.unit}
                onChange={(quantity) => onQuantityChange(item.key, quantity)}
              />
              <span className={styles.calories}>
                {Math.round(portionNutrition(item).calories)} {t('common:units.kcal')}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <Button
        variant="gradient"
        fullWidth
        className={styles.review}
        disabled={items.length === 0}
        onClick={onReview}
      >
        {t('selection.review')}
      </Button>
    </div>
  );
}
