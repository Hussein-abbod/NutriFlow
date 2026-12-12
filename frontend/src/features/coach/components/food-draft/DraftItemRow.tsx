import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import {
  availableUnits,
  portionNutrition,
  QuantityStepper,
  useFoodName,
  type FoodItem,
} from '@/features/food-log';
import { formatCalories, portionAmount } from '../../utils/foodDraft';
import styles from './DraftItemRow.module.css';

export interface DraftItemRowProps {
  item: FoodItem;
  onQuantityChange: (quantity: number) => void;
  onUnitChange: (unit: string) => void;
  onRemove: () => void;
}

/** One found food: name, kcal and ×; then − amount +, the unit and what it weighs. */
export function DraftItemRow({
  item,
  onQuantityChange,
  onUnitChange,
  onRemove,
}: DraftItemRowProps) {
  const { t } = useTranslation(['coach', 'common']);
  const foodName = useFoodName();
  const name = foodName(item);
  const unitId = useId();
  const amount = portionAmount(item);
  return (
    <div className={styles.row}>
      <div className={styles.top}>
        <p className={styles.name}>{name}</p>
        <p className={styles.kcal}>
          {formatCalories(portionNutrition(item).calories)}
          <span className={styles.kcalUnit}>{` ${t('common:units.kcal')}`}</span>
        </p>
        <button
          type="button"
          className={styles.remove}
          aria-label={t('draft.remove', { name: name })}
          onClick={onRemove}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className={styles.controls}>
        <span className={styles.stepper}>
          <QuantityStepper
            foodName={name}
            quantity={item.quantity}
            unit={item.unit}
            portions={item.portions}
            onChange={onQuantityChange}
            showUnit={false}
          />
        </span>
        <label htmlFor={unitId} className="visually-hidden">
          {t('draft.unitFor', { name: name })}
        </label>
        <span className={styles.unitField}>
          <select
            id={unitId}
            className={styles.unit}
            value={item.unit}
            onChange={(event) => onUnitChange(event.target.value)}
          >
            {availableUnits(item).map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
          <Icon name="expandMore" size={16} className={styles.chevron} />
        </span>
        {amount && <span className={styles.amount}>= {amount}</span>}
      </div>
    </div>
  );
}
