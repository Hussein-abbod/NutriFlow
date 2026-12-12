import { useTranslation } from 'react-i18next';
import { Button } from '@/components';
import { useFoodName } from '../../hooks/useFoodName';
import { portionNutrition, type FoodItem } from '../../model/foodItem';
import { QuantityStepper } from '../QuantityStepper';
import styles from './FoundFoodCard.module.css';

export interface FoundFoodCardProps {
  item: FoodItem;
  onQuantityChange: (quantity: number) => void;
  onRescan: () => void;
  onConfirm: () => void;
}

/** `_FoundFoodCard`: the scanned product, its amount and kcal, Rescan / Confirm. */
export function FoundFoodCard({ item, onQuantityChange, onRescan, onConfirm }: FoundFoodCardProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const foodName = useFoodName();
  const name = foodName(item);
  return (
    <section className={styles.card} aria-labelledby="found-food-name">
      <h2 id="found-food-name" className={styles.name} dir="auto">
        {name}
      </h2>
      {item.brandName && (
        <p className={styles.brand} dir="auto">
          {item.brandName}
        </p>
      )}
      <div className={styles.stepper}>
        <QuantityStepper
          size="large"
          foodName={name}
          quantity={item.quantity}
          unit={item.unit}
          portions={item.portions}
          onChange={onQuantityChange}
        />
      </div>
      <p className={styles.calories}>
        {Math.round(portionNutrition(item).calories)} {t('common:units.kcal')}
      </p>
      <div className={styles.actions}>
        <Button variant="outlined" onClick={onRescan}>
          {t('barcode.rescan')}
        </Button>
        <Button variant="gradient" onClick={onConfirm}>
          {t('common:actions.confirm')}
        </Button>
      </div>
    </section>
  );
}
