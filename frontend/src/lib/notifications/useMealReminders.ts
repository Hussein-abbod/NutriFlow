import { useEffect } from 'react';
import { useLanguageStore } from '@/lib/i18n';
import { notifications } from '@/lib/platform/notifications';
import { dailyReminders } from './messages';
import { useNotificationSettings } from './notificationSettings';

/**
 * NotificationService.init: while the signed-in app is open and the user turned reminders
 * on, the daily meal reminders are scheduled. Leaving the app (logout) cancels them.
 * A new time or language schedules them again, so they arrive when and how the user chose.
 */
export function useMealReminders() {
  const remindersEnabled = useNotificationSettings((state) => state.remindersEnabled);
  const reminderTimes = useNotificationSettings((state) => state.reminderTimes);
  const language = useLanguageStore((state) => state.language);

  useEffect(() => {
    if (!remindersEnabled || notifications.permission() !== 'granted') return;
    notifications.scheduleDailyReminders(dailyReminders(reminderTimes));
    return () => notifications.cancelDailyReminders();
  }, [remindersEnabled, reminderTimes, language]);
}
