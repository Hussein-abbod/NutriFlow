import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, TextField } from '@/components';
import type { CustomFoodDto, MealType } from '@/types/api';
import { useRecipeForm } from '../../../hooks/useRecipeForm';
import { CUSTOM_FOOD_LIMITS } from '../../../schemas/limits';
import type { RecipeValues } from '../../../schemas/recipeSchema';
import { ErrorBanner } from '../../ErrorBanner';
import { AddTileButton } from '../AddTileButton';
import { IngredientPicker } from './IngredientPicker';
import { IngredientRow } from './IngredientRow';
import { RecipeTotals } from './RecipeTotals';
import styles from './RecipeForm.module.css';

export interface RecipeFormProps {
  /** The recipe being changed, or null for a new one. */
  food: CustomFoodDto | null;
  /** Meal of the Add Food screen (the catalog search asks for it). */
  meal: MealType;
  /** The ingredient search is shown instead of the recipe. */
  picking: boolean;
  onPickingChange: (picking: boolean) => void;
  saving: boolean;
  serverError: string | null;
  onSubmit: (values: RecipeValues) => void;
}

/**
 * A food built from ingredients in the food database: the user adds each one with its amount,
 * and names it; the nutrition is added up as they type.
 */
export function RecipeForm({
  food,
  meal,
  picking,
  onPickingChange,
  saving,
  serverError,
  onSubmit,
}: RecipeFormProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const { form, ingredients, lines, totals, isAdded, toggle } = useRecipeForm(food);
  const { errors } = form.formState;
  const headingId = useId();
  const ingredientsError = errors.ingredients?.message ?? errors.ingredients?.root?.message;

  // The form stays mounted while picking, so the typed values are kept.
  if (picking) {
    return (
      <IngredientPicker
        meal={meal}
        count={lines.length}
        isAdded={isAdded}
        onToggle={toggle}
        onDone={() => onPickingChange(false)}
      />
    );
  }

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
    >
      <TextField
        label={t('recipe.name')}
        helperText={t('recipe.nameHelper')}
        autoComplete="off"
        maxLength={CUSTOM_FOOD_LIMITS.nameMax}
        error={errors.name?.message}
        {...form.register('name')}
      />

      <section className={styles.section} aria-labelledby={headingId}>
        <div className={styles.sectionHeader}>
          <h3 id={headingId} className={styles.heading}>
            {t('recipe.ingredients')}
          </h3>
          {lines.length > 0 && <span className={styles.count}>{lines.length}</span>}
        </div>

        {ingredients.fields.length > 0 ? (
          <ul className={styles.ingredients} aria-label={t('recipe.ingredients')}>
            {ingredients.fields.map((field, index) => {
              const line = lines[index];
              if (!line) return null;
              return (
                <IngredientRow
                  key={field.id}
                  line={line}
                  amountField={form.register(`ingredients.${index}.amount`)}
                  error={errors.ingredients?.[index]?.amount?.message}
                  onRemove={() => ingredients.remove(index)}
                />
              );
            })}
          </ul>
        ) : (
          <p className={styles.empty}>{t('recipe.empty')}</p>
        )}

        {ingredientsError && (
          <p className={styles.error} role="alert">
            {ingredientsError}
          </p>
        )}

        <AddTileButton onClick={() => onPickingChange(true)}>
          {t(lines.length === 0 ? 'recipe.addFirst' : 'recipe.addMore')}
        </AddTileButton>
      </section>

      <RecipeTotals totals={totals} />

      {serverError && <ErrorBanner className={styles.serverError} message={serverError} />}

      <Button
        type="submit"
        variant="gradient"
        fullWidth
        className={styles.save}
        loading={saving}
        loadingLabel={t('common:status.saving')}
      >
        {t(food ? 'customFood.saveChanges' : 'recipe.save')}
      </Button>
    </form>
  );
}
