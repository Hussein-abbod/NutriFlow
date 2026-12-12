import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { useFoodName } from '../../hooks/useFoodName';
import { formatQuantity, portionNutrition, type FoodItem } from '../../model/foodItem';
import { unitLabel } from '../../model/units';
import styles from './ConfirmItemRow.module.css';

export interface ConfirmItemRowProps {
  item: FoodItem;
  onEdit: () => void;
  onRemove: () => void;
}

/** One food on FoodConfirmScreen: tap the portion pill to edit it, × to drop the food. */
export function ConfirmItemRow({ item, onEdit, onRemove }: ConfirmItemRowProps) {
  const { t } = useTranslation('foodLog');
  const foodName = useFoodName();
  const name = foodName(item);
  const portion = `${formatQuantity(item.quantity)} ${unitLabel(item.unit)}`;
  const calories = Math.round(portionNutrition(item).calories);
  return (
    <div className={styles.row}>
      <span className={styles.badge} aria-hidden="true">
        <Icon name="restaurant" size={18} />
      </span>
      <div className={styles.text}>
        <p className={styles.name} dir="auto">
          {name}
        </p>
        {item.brandName && (
          <p className={styles.brand} dir="auto">
            {item.brandName}
          </p>
        )}
      </div>
      <button type="button" className={styles.portion} onClick={onEdit}>
        <span className="visually-hidden">{t('meal.editItem', { name: name })}: </span>
        <span className={styles.portionText}>
          <span className={styles.amount}>{portion}</span>{' '}
          <span className={styles.kcal}>{t('amount.kcal', { value: calories })}</span>
        </span>
        <Icon name="edit" size={14} className={styles.editIcon} />
      </button>
      <button
        type="button"
        className={styles.remove}
        aria-label={t('meal.removeItem', { name: name })}
        onClick={onRemove}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
