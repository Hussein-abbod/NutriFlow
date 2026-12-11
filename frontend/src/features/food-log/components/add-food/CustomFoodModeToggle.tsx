import { useId } from 'react';
import styles from './CustomFoodModeToggle.module.css';

/** How a new food is described: its own nutrition values, or ingredients from the catalog. */
export type CustomFoodMode = 'values' | 'recipe';

export interface CustomFoodModeToggleProps {
  value: CustomFoodMode;
  onChange: (mode: CustomFoodMode) => void;
}

const MODES: readonly { mode: CustomFoodMode; label: string }[] = [
  { mode: 'values', label: 'Enter nutrition' },
  { mode: 'recipe', label: 'From ingredients' },
];

/** Segmented switch at the top of the New food sheet. */
export function CustomFoodModeToggle({ value, onChange }: CustomFoodModeToggleProps) {
  const name = useId();
  return (
    <fieldset className={styles.toggle}>
      <legend className="visually-hidden">How to add the nutrition</legend>
      {MODES.map(({ mode, label }) => (
        <label key={mode} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={mode}
            checked={value === mode}
            className="visually-hidden"
            onChange={() => onChange(mode)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
