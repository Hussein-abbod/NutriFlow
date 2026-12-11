import type { UseFormRegisterReturn } from 'react-hook-form';
import { Icon, TextField } from '@/components';
import { lineNutrition, type RecipeLine } from '../../../model/recipe';
import styles from './IngredientRow.module.css';

export interface IngredientRowProps {
  /** The ingredient with the amount typed so far (0 while it cannot be read). */
  line: RecipeLine;
  amountField: UseFormRegisterReturn;
  error?: string;
  onRemove: () => void;
}

const grams = (value: number) => `${Math.round(value * 10) / 10} g`;

/** One ingredient of a recipe: its name, how much goes in and what that amount gives. */
export function IngredientRow({ line, amountField, error, onRemove }: IngredientRowProps) {
  const { ingredient } = line;
  const nutrition = lineNutrition(line);

  return (
    <li className={styles.row}>
      <div className={styles.text}>
        <p className={styles.name}>{ingredient.foodName}</p>
        {ingredient.brandName && <p className={styles.brand}>{ingredient.brandName}</p>}
        <p className={styles.detail}>
          <strong>{Math.round(nutrition.calories)} kcal</strong>
          <span>P {grams(nutrition.protein)}</span>
          <span>C {grams(nutrition.carbs)}</span>
          <span>F {grams(nutrition.fat)}</span>
        </p>
      </div>
      <TextField
        label="Amount"
        aria-label={`Amount (${ingredient.unit}) of ${ingredient.foodName}`}
        endAdornment={
          <span className={styles.unit} aria-hidden="true">
            {ingredient.unit}
          </span>
        }
        className={styles.amount}
        inputMode="decimal"
        autoComplete="off"
        error={error}
        {...amountField}
      />
      <button
        type="button"
        className={styles.remove}
        aria-label={`Remove ${ingredient.foodName}`}
        onClick={onRemove}
      >
        <Icon name="deleteOutline" size={20} />
      </button>
    </li>
  );
}
