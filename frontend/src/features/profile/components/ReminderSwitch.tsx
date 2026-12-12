import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { showSnackbar } from '@/components';
import { useIntlLocale } from '@/lib/i18n';
import {
  reminderTimesLabel,
  useNotificationSettings,
  useReminderSettings,
  type ReminderStatus,
} from '@/lib/notifications';
import { ReminderTimesPicker } from './ReminderTimesPicker';
import { SettingRow } from './SettingRow';
import styles from './ReminderSwitch.module.css';

function useDescription(status: ReminderStatus): string {
  const { t } = useTranslation('profile');
  const locale = useIntlLocale();
  const times = useNotificationSettings((state) => state.reminderTimes);
  if (status === 'blocked') return t('settings.reminders.blocked');
  if (status === 'unsupported') return t('settings.reminders.unsupported');
  return t('settings.reminders.description', { times: reminderTimesLabel(times, locale) });
}

/** Meal reminders (notification_service.dart), switched on and timed here per device. */
export function ReminderSwitch() {
  const { t } = useTranslation('profile');
  const { status, asking, enable, disable } = useReminderSettings();
  const description = useDescription(status);
  const labelId = useId();
  const descriptionId = useId();
  const on = status === 'on';

  const toggle = async () => {
    if (on) {
      disable();
      return;
    }
    const result = await enable();
    if (result === 'on') showSnackbar(t('settings.reminders.turnedOn'));
    else if (result === 'blocked') showSnackbar(t('settings.reminders.blockedToast'), 'error');
  };

  return (
    <div className={styles.group}>
      <SettingRow
        label={t('settings.reminders.label')}
        description={description}
        labelId={labelId}
        descriptionId={descriptionId}
      >
        <button
          type="button"
          role="switch"
          className={styles.switch}
          aria-checked={on}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          disabled={asking || status === 'blocked' || status === 'unsupported'}
          onClick={() => void toggle()}
        >
          <span className={styles.thumb} aria-hidden="true" />
        </button>
      </SettingRow>
      {on && <ReminderTimesPicker />}
    </div>
  );
}
