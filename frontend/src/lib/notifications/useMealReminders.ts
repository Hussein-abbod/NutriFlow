import { useEffect } from 'react';
import { useLanguageStore } from '@/lib/i18n';
import { notifications } from '@/lib/platform/notifications';
import { dailyReminders } from './messages';
import { useNotificationSettings } from './notificationSettings';

/**
 * NotificationService.init: while the signed-in app is open and the user turned reminders
 * on, the daily meal reminders are scheduled. Leaving the app (logout) cancels them.
 * A language change schedules them again, so they arrive in the new language.
 */
export function useMealReminders() {
  const remindersEnabled = useNotificationSettings((state) => state.remindersEnabled);
  const language = useLanguageStore((state) => state.language);

  useEffect(() => {
    if (!remindersEnabled || notifications.permission() !== 'granted') return;
    notifications.scheduleDailyReminders(dailyReminders());
    return () => notifications.cancelDailyReminders();
  }, [remindersEnabled, language]);
}
