import { currentLanguage, i18n, intlLocaleOf } from '@/lib/i18n';
import type { AppNotification, DailyReminder } from '@/lib/platform/notifications';

type ReminderMeal = 'breakfast' | 'lunch' | 'dinner';

/** notification_service.dart `_scheduleDailyReminders`: 8:00, 14:00 and 20:00 local time. */
const REMINDER_TIMES: readonly { meal: ReminderMeal; hour: number; minute: number }[] = [
  { meal: 'breakfast', hour: 8, minute: 0 },
  { meal: 'lunch', hour: 14, minute: 0 },
  { meal: 'dinner', hour: 20, minute: 0 },
];

/** The daily reminders, written in the current language (schedule them again when it changes). */
export function dailyReminders(): DailyReminder[] {
  return REMINDER_TIMES.map(({ meal, hour, minute }) => ({
    tag: `reminder-${meal}`,
    hour,
    minute,
    title: i18n.t(`notifications.${meal}.title`),
    body: i18n.t(`notifications.${meal}.body`),
  }));
}

/** `showTargetReachedNotification`, in the current language. */
export function targetReachedNotification(): AppNotification {
  return {
    tag: 'target-reached',
    title: i18n.t('notifications.targetReached.title'),
    body: i18n.t('notifications.targetReached.body'),
  };
}

/** "8:00, 14:00 and 20:00" in the user's language (defaults to the current one). */
export function reminderTimesLabel(locale = intlLocaleOf(currentLanguage())): string {
  const times = REMINDER_TIMES.map(({ hour, minute }) =>
    new Date(2000, 0, 1, hour, minute).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    }),
  );
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(times);
}
