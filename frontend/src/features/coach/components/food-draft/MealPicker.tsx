import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { MEALS } from '@/features/food-log';
import { useIntlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils/cn';
import type { MealType } from '@/types/api';
import styles from './MealPicker.module.css';

export interface MealPickerProps {
  /** Null when the coach could not tell the meal from the time: the user must pick it. */
  meal: MealType | null;
  onChange: (meal: MealType) => void;
  /** When the user said what they ate (ISO date-time). */
  reportedAt: string;
  /** Id of the "pick a meal" hint shown while no meal is chosen. */
  hintId: string;
}

/** "Adding to [Breakfast ▾]" with the time the food was reported. */
export function MealPicker({ meal, onChange, reportedAt, hintId }: MealPickerProps) {
  const { t } = useTranslation(['coach', 'common']);
  const locale = useIntlLocale();
  const selectId = useId();
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const missing = meal === null;
  return (
    <div className={styles.picker}>
      <label htmlFor={selectId} className={styles.label}>
        {t('draft.addingTo')}
      </label>
      <span className={cn(styles.field, missing && styles.missing)}>
        <select
          id={selectId}
          className={styles.select}
          value={meal ?? ''}
          aria-invalid={missing || undefined}
          aria-describedby={missing ? hintId : undefined}
          onChange={(event) => {
            const picked = MEALS.find((option) => option.type === event.target.value);
            if (picked) onChange(picked.type);
          }}
        >
          {missing && (
            <option value="" disabled>
              {t('draft.chooseMeal')}
            </option>
          )}
          {MEALS.map((option) => (
            <option key={option.type} value={option.type}>
              {t(`common:meals.${option.type}`)}
            </option>
          ))}
        </select>
        <Icon name="expandMore" size={18} className={styles.chevron} />
      </span>
      <time className={styles.time} dateTime={reportedAt}>
        {time.format(new Date(reportedAt))}
      </time>
    </div>
  );
}
