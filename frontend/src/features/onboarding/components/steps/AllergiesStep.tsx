import { useTranslation } from 'react-i18next';
import { Icon, TextField } from '@/components';
import { cn } from '@/lib/utils/cn';
import { COMMON_ALLERGIES, STEP, stepFormId } from '../../constants';
import { useAllergiesForm } from '../../hooks/useAllergiesForm';
import { useDraftSync } from '../../hooks/useDraftSync';
import type { AllergiesFormValues } from '../../schemas/allergiesSchema';
import { ChoiceTile } from '../ChoiceTile';
import { StepHeader } from '../StepHeader';
import styles from './AllergiesStep.module.css';
import stepStyles from './Step.module.css';

export interface AllergiesStepProps {
  defaultValues: AllergiesFormValues;
  onDraftChange: (values: AllergiesFormValues) => void;
  /** The final list for POST /onboarding/allergies (empty for "None"). */
  onSubmit: (allergies: string[]) => void;
}

/** step_allergies.dart: common allergy chips, "Custom" with a free-text field, and "None". */
export function AllergiesStep({ defaultValues, onDraftChange, onSubmit }: AllergiesStepProps) {
  const { t } = useTranslation('onboarding');
  const {
    form,
    isNone,
    isCustom,
    isSelected,
    toggleAllergy,
    toggleCustom,
    toggleNone,
    selectedName,
    noneField,
  } = useAllergiesForm(defaultValues);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;
  useDraftSync(form, onDraftChange);

  return (
    <form
      id={stepFormId(STEP.allergies)}
      className={stepStyles.step}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label={t('allergies.formLabel')}
    >
      <StepHeader
        icon="healthAndSafetyOutlined"
        title={t('allergies.title')}
        subtitle={t('allergies.subtitle')}
      />

      <fieldset className={cn(stepStyles.fieldset, stepStyles.afterHeader)}>
        <legend className="visually-hidden">{t('allergies.legend')}</legend>
        <div className={styles.chips}>
          {COMMON_ALLERGIES.map((allergy) => {
            const checked = isSelected(allergy.value);
            return (
              <ChoiceTile
                key={allergy.value}
                type="checkbox"
                layout="chip"
                name={selectedName}
                value={allergy.value}
                checked={checked}
                selected={checked}
                onChange={() => toggleAllergy(allergy.value)}
              >
                <Icon name={allergy.icon} size={18} />
                <span className={cn(styles.chipLabel, checked && stepStyles.selectedText)}>
                  {t(allergy.labelKey)}
                </span>
                {checked && <Icon name="checkCircle" size={16} />}
              </ChoiceTile>
            );
          })}
          <ChoiceTile
            type="checkbox"
            layout="chip"
            checked={isCustom}
            selected={isCustom}
            onChange={toggleCustom}
          >
            <Icon name="edit" size={18} />
            <span className={cn(styles.chipLabel, isCustom && stepStyles.selectedText)}>
              {t('allergies.custom')}
            </span>
            {isCustom && <Icon name="checkCircle" size={16} />}
          </ChoiceTile>
        </div>
      </fieldset>

      <ChoiceTile
        className={styles.none}
        type="checkbox"
        layout="toggle"
        name={noneField.name}
        checked={isNone}
        selected={isNone}
        onChange={toggleNone}
        onBlur={noneField.onBlur}
      >
        <Icon name="checkCircleOutline" size={18} />
        <span className={cn(styles.chipLabel, isNone && stepStyles.selectedText)}>
          {t('allergies.none')}
        </span>
      </ChoiceTile>

      {isCustom && (
        <TextField
          className={styles.other}
          variant="glass"
          label={t('allergies.other')}
          helperText={t('allergies.otherHelp')}
          autoComplete="off"
          error={errors.other?.message}
          {...register('other')}
        />
      )}
    </form>
  );
}
