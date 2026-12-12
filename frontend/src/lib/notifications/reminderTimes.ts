import { z } from 'zod';

export const REMINDER_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type ReminderMeal = (typeof REMINDER_MEALS)[number];

/** 24-hour "HH:MM", the value of an `<input type="time">`. */
export const reminderTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export type ReminderTimes = Record<ReminderMeal, string>;

/** notification_service.dart `_scheduleDailyReminders`: 8:00, 14:00 and 20:00 local time. */
export const DEFAULT_REMINDER_TIMES: ReminderTimes = {
  breakfast: '08:00',
  lunch: '14:00',
  dinner: '20:00',
};

/** Stored times, each one checked; anything missing or broken falls back to its default. */
export function parseReminderTimes(stored: string | null): ReminderTimes {
  let raw: unknown = null;
  try {
    raw = stored === null ? null : JSON.parse(stored);
  } catch {
    raw = null;
  }
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const times = { ...DEFAULT_REMINDER_TIMES };
  for (const meal of REMINDER_MEALS) {
    const parsed = reminderTimeSchema.safeParse(record[meal]);
    if (parsed.success) times[meal] = parsed.data;
  }
  return times;
}

export function toHourMinute(time: string): { hour: number; minute: number } {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return { hour, minute };
}
