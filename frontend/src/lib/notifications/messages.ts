import { currentLanguage, i18n, intlLocaleOf } from '@/lib/i18n';
import type { AppNotification, DailyReminder } from '@/lib/platform/notifications';
import { REMINDER_MEALS, toHourMinute, type ReminderTimes } from './reminderTimes';

/** The daily reminders, written in the current language (schedule them again when it changes). */
export function dailyReminders(times: ReminderTimes): DailyReminder[] {
  return REMINDER_MEALS.map((meal) => ({
    tag: `reminder-${meal}`,
    ...toHourMinute(times[meal]),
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
export function reminderTimesLabel(
  times: ReminderTimes,
  locale = intlLocaleOf(currentLanguage()),
): string {
  const labels = REMINDER_MEALS.map((meal) => toHourMinute(times[meal])).map(({ hour, minute }) =>
    new Date(2000, 0, 1, hour, minute).toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
    }),
  );
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(labels);
}
