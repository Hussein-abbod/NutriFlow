import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Icon, TextField } from '@/components';
import { useIntlLocale } from '@/lib/i18n';
import { useFormatGrams } from '../../../hooks/useFormatGrams';
import { useFoodName } from '../../../hooks/useFoodName';
import { lineNutrition, type RecipeLine } from '../../../model/recipe';
import styles from './IngredientRow.module.css';

export interface IngredientRowProps {
  /** The ingredient with the amount typed so far (0 while it cannot be read). */
  line: RecipeLine;
  amountField: UseFormRegisterReturn;
  error?: string;
  onRemove: () => void;
}

/** One ingredient of a recipe: its name, how much goes in and what that amount gives. */
export function IngredientRow({ line, amountField, error, onRemove }: IngredientRowProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const foodName = useFoodName();
  const locale = useIntlLocale();
  const grams = useFormatGrams();
  const { ingredient } = line;
  const nutrition = lineNutrition(line);

  return (
    <li className={styles.row}>
      <div className={styles.text}>
        <p className={styles.name} dir="auto">
          {foodName(ingredient)}
        </p>
        {ingredient.brandName && (
          <p className={styles.brand} dir="auto">
            {ingredient.brandName}
          </p>
        )}
        <p className={styles.detail}>
          <strong>
            {Math.round(nutrition.calories).toLocaleString(locale)} {t('common:units.kcal')}
          </strong>
          <span>
            {t('recipe.proteinShort')} {grams(nutrition.protein)}
          </span>
          <span>
            {t('recipe.carbsShort')} {grams(nutrition.carbs)}
          </span>
          <span>
            {t('recipe.fatShort')} {grams(nutrition.fat)}
          </span>
        </p>
      </div>
      <TextField
        label={t('recipe.amount')}
        aria-label={t('recipe.amountOf', { unit: ingredient.unit, name: foodName(ingredient) })}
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
        aria-label={t('results.remove', { name: foodName(ingredient) })}
        onClick={onRemove}
      >
        <Icon name="deleteOutline" size={20} />
      </button>
    </li>
  );
}
