import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { REMINDER_MEALS, useNotificationSettings } from '@/lib/notifications';
import styles from './ReminderTimesPicker.module.css';

/** When each meal reminder arrives; a change reschedules the reminders right away. */
export function ReminderTimesPicker() {
  const { t } = useTranslation(['profile', 'common']);
  const times = useNotificationSettings((state) => state.reminderTimes);
  const setReminderTime = useNotificationSettings((state) => state.setReminderTime);
  const idPrefix = useId();

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{t('settings.reminders.timesLabel')}</legend>
      {REMINDER_MEALS.map((meal) => {
        const inputId = `${idPrefix}-${meal}`;
        return (
          <div key={meal} className={styles.row}>
            <label htmlFor={inputId} className={styles.meal}>
              {t(`common:meals.${meal}`)}
            </label>
            <input
              id={inputId}
              type="time"
              step={60}
              required
              className={styles.time}
              value={times[meal]}
              onChange={(event) => setReminderTime(meal, event.target.value)}
            />
          </div>
        );
      })}
    </fieldset>
  );
}
