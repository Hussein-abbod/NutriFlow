import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import { formatQuantity, quantityInGrams, quantityStep, type FoodPortion } from '../model/foodItem';
import { unitLabel } from '../model/units';
import { FOOD_LIMITS } from '../schemas/limits';
import styles from './QuantityStepper.module.css';

export interface QuantityStepperProps {
  foodName: string;
  quantity: number;
  unit: string;
  portions?: readonly FoodPortion[];
  onChange: (quantity: number) => void;
  /** `large`: the barcode result card (filled 32px icons, 20px value). */
  size?: 'compact' | 'large';
  /** `false` when the unit is shown next to the stepper (it is still read out). */
  showUnit?: boolean;
}

function canIncrease(quantity: number, unit: string, portions?: readonly FoodPortion[]): boolean {
  return (
    quantity <= FOOD_LIMITS.quantityMax &&
    quantityInGrams(quantity, unit, portions) <= FOOD_LIMITS.portionGramsMax
  );
}

/** − amount + : steps of 10 for g / ml, 1 for other units; never reaches 0. */
export function QuantityStepper({
  foodName,
  quantity,
  unit,
  portions,
  onChange,
  size = 'compact',
  showUnit = true,
}: QuantityStepperProps) {
  const { t } = useTranslation('foodLog');
  const step = quantityStep(unit);
  const large = size === 'large';
  return (
    <div
      className={cn(styles.stepper, large && styles.large)}
      role="group"
      aria-label={t('stepper.amountOf', { food: foodName })}
    >
      <button
        type="button"
        className={styles.button}
        aria-label={t('stepper.less', { food: foodName })}
        disabled={quantity <= step}
        onClick={() => onChange(quantity - step)}
      >
        <Icon name={large ? 'removeCircle' : 'removeCircleOutline'} size={large ? 32 : 24} />
      </button>
      <output className={styles.value} aria-live="polite">
        {showUnit ? (
          `${formatQuantity(quantity)} ${unitLabel(unit)}`
        ) : (
          <>
            {formatQuantity(quantity)} <span className="visually-hidden">{unitLabel(unit)}</span>
          </>
        )}
      </output>
      <button
        type="button"
        className={styles.button}
        aria-label={t('stepper.more', { food: foodName })}
        disabled={!canIncrease(quantity + step, unit, portions)}
        onClick={() => onChange(quantity + step)}
      >
        <Icon name={large ? 'addCircle' : 'addCircleOutline'} size={large ? 32 : 24} />
      </button>
    </div>
  );
}
