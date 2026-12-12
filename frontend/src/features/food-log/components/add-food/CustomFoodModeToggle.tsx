import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './CustomFoodModeToggle.module.css';

/** How a new food is described: its own nutrition values, or ingredients from the catalog. */
export type CustomFoodMode = 'values' | 'recipe';

export interface CustomFoodModeToggleProps {
  value: CustomFoodMode;
  onChange: (mode: CustomFoodMode) => void;
}

const MODES: readonly CustomFoodMode[] = ['values', 'recipe'];

/** Segmented switch at the top of the New food sheet. */
export function CustomFoodModeToggle({ value, onChange }: CustomFoodModeToggleProps) {
  const { t } = useTranslation('addFood');
  const name = useId();
  return (
    <fieldset className={styles.toggle}>
      <legend className="visually-hidden">{t('customFood.modeLegend')}</legend>
      {MODES.map((mode) => (
        <label key={mode} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={mode}
            checked={value === mode}
            className="visually-hidden"
            onChange={() => onChange(mode)}
          />
          {t(`customFood.modes.${mode}`)}
        </label>
      ))}
    </fieldset>
  );
}
