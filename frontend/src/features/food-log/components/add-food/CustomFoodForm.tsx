import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, TextField } from '@/components';
import type { CustomFoodDto } from '@/types/api';
import {
  customFoodFormValues,
  customFoodSchema,
  type CustomFoodForm as CustomFoodFormInput,
  type CustomFoodValues,
} from '../../schemas/customFoodSchema';
import { CUSTOM_FOOD_LIMITS } from '../../schemas/limits';
import { ErrorBanner } from '../ErrorBanner';
import styles from './CustomFoodForm.module.css';

export interface CustomFoodFormProps {
  /** The food being changed, or null for a new one. */
  food: CustomFoodDto | null;
  saving: boolean;
  /** Why the last save failed (e.g. the name is already taken). */
  serverError: string | null;
  onSubmit: (values: CustomFoodValues) => void;
}

const NUMBER_INPUT = { inputMode: 'decimal', autoComplete: 'off' } as const;

/** Name, serving size (g or ml) and the calories and macros of one serving. */
export function CustomFoodForm({ food, saving, serverError, onSubmit }: CustomFoodFormProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const withUnit = (label: string, unit: string) => t('customFood.fieldWithUnit', { label, unit });
  const form = useForm<CustomFoodFormInput, unknown, CustomFoodValues>({
    resolver: zodResolver(customFoodSchema),
    defaultValues: customFoodFormValues(food),
  });
  const { errors } = form.formState;
  const unit = form.watch('servingUnit');

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
    >
      <TextField
        label={t('customFood.name')}
        autoComplete="off"
        maxLength={CUSTOM_FOOD_LIMITS.nameMax}
        error={errors.name?.message}
        {...form.register('name')}
      />

      <div className={styles.servingRow}>
        <TextField
          label={t('customFood.servingSize')}
          className={styles.servingSize}
          helperText={t(unit === 'ml' ? 'customFood.millilitresHelper' : 'customFood.gramsHelper')}
          error={errors.servingSize?.message}
          {...NUMBER_INPUT}
          {...form.register('servingSize')}
        />
        <fieldset className={styles.units}>
          <legend className="visually-hidden">{t('customFood.servingUnit')}</legend>
          {(['g', 'ml'] as const).map((option) => (
            <label key={option} className={styles.unit}>
              <input
                type="radio"
                value={option}
                className="visually-hidden"
                {...form.register('servingUnit')}
              />
              {t(`common:units.${option}`)}
            </label>
          ))}
        </fieldset>
      </div>

      <h3 className={styles.heading}>{t('customFood.perServing')}</h3>
      <div className={styles.nutrients}>
        <TextField
          label={withUnit(t('common:nutrients.calories'), t('common:units.kcal'))}
          error={errors.calories?.message}
          {...NUMBER_INPUT}
          {...form.register('calories')}
        />
        <TextField
          label={withUnit(t('common:nutrients.protein'), t('common:units.g'))}
          error={errors.protein?.message}
          {...NUMBER_INPUT}
          {...form.register('protein')}
        />
        <TextField
          label={withUnit(t('common:nutrients.carbs'), t('common:units.g'))}
          error={errors.carbs?.message}
          {...NUMBER_INPUT}
          {...form.register('carbs')}
        />
        <TextField
          label={withUnit(t('common:nutrients.fat'), t('common:units.g'))}
          error={errors.fat?.message}
          {...NUMBER_INPUT}
          {...form.register('fat')}
        />
      </div>

      {serverError && <ErrorBanner className={styles.serverError} message={serverError} />}

      <Button
        type="submit"
        variant="gradient"
        fullWidth
        className={styles.save}
        loading={saving}
        loadingLabel={t('common:status.saving')}
      >
        {t(food ? 'customFood.saveChanges' : 'customFood.save')}
      </Button>
    </form>
  );
}
