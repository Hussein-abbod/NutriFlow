import { useTranslation } from 'react-i18next';
import { Button, Icon, showSnackbar } from '@/components';
import {
  reminderTimesLabel,
  useNotificationSettings,
  useReminderSettings,
} from '@/lib/notifications';
import styles from './ReminderPrompt.module.css';

/**
 * Asks about meal reminders at a sensible moment: after the user has logged food today,
 * once, and only while the browser has not been asked yet (Flutter asked at app start).
 */
export function ReminderPrompt() {
  const { t } = useTranslation('foodLog');
  const { canAsk, asking, enable } = useReminderSettings();
  const dismissed = useNotificationSettings((state) => state.promptDismissed);
  const dismiss = useNotificationSettings((state) => state.dismissPrompt);
  const times = useNotificationSettings((state) => state.reminderTimes);
  if (!canAsk || dismissed) return null;

  const turnOn = async () => {
    const status = await enable();
    dismiss();
    if (status === 'on') showSnackbar(t('reminder.on'));
    else if (status === 'blocked') showSnackbar(t('reminder.blocked'), 'error');
  };

  return (
    <section className={styles.prompt} aria-labelledby="reminder-prompt-title">
      <span className={styles.icon} aria-hidden="true">
        <Icon name="notificationsOutlined" size={22} />
      </span>
      <div className={styles.text}>
        <h2 id="reminder-prompt-title" className={styles.title}>
          {t('reminder.title')}
        </h2>
        <p className={styles.body}>{t('reminder.body', { times: reminderTimesLabel(times) })}</p>
        <div className={styles.actions}>
          <Button variant="text" onClick={dismiss} disabled={asking}>
            {t('reminder.notNow')}
          </Button>
          <Button
            variant="outlined"
            loading={asking}
            loadingLabel={t('reminder.turningOn')}
            onClick={() => void turnOn()}
          >
            {t('reminder.turnOn')}
          </Button>
        </div>
      </div>
    </section>
  );
}
