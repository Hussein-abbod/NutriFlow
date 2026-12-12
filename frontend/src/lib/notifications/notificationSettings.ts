import { create } from 'zustand';
import {
  DEFAULT_REMINDER_TIMES,
  parseReminderTimes,
  reminderTimeSchema,
  type ReminderMeal,
  type ReminderTimes,
} from './reminderTimes';

const REMINDERS_KEY = 'nutriflow.reminders';
const REMINDER_TIMES_KEY = 'nutriflow.reminderTimes';
const PROMPT_DISMISSED_KEY = 'nutriflow.remindersPromptDismissed';
const TARGET_NOTIFIED_KEY = 'nutriflow.targetNotifiedOn';

/** Device preferences only (never anything sensitive), so localStorage is fine. */
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Not remembered across visits; still applies now.
  }
}

interface NotificationSettingsState {
  /** The user turned meal reminders on (on this device). */
  remindersEnabled: boolean;
  /** When each meal reminder fires, chosen by the user. */
  reminderTimes: ReminderTimes;
  /** "Not now" on the food-log prompt: don't ask again. */
  promptDismissed: boolean;
  setRemindersEnabled: (enabled: boolean) => void;
  /** Ignores anything that is not a valid "HH:MM" (an emptied time field). */
  setReminderTime: (meal: ReminderMeal, time: string) => void;
  dismissPrompt: () => void;
}

export const useNotificationSettings = create<NotificationSettingsState>((set, get) => ({
  remindersEnabled: read(REMINDERS_KEY) === 'on',
  reminderTimes: parseReminderTimes(read(REMINDER_TIMES_KEY)),
  promptDismissed: read(PROMPT_DISMISSED_KEY) === 'yes',
  setRemindersEnabled: (enabled) => {
    write(REMINDERS_KEY, enabled ? 'on' : null);
    set({ remindersEnabled: enabled });
  },
  setReminderTime: (meal, time) => {
    const parsed = reminderTimeSchema.safeParse(time);
    if (!parsed.success || get().reminderTimes[meal] === parsed.data) return;
    const reminderTimes = { ...get().reminderTimes, [meal]: parsed.data };
    write(REMINDER_TIMES_KEY, JSON.stringify(reminderTimes));
    set({ reminderTimes });
  },
  dismissPrompt: () => {
    write(PROMPT_DISMISSED_KEY, 'yes');
    set({ promptDismissed: true });
  },
}));

/**
 * Forget this device's reminder choices (logout, session expiry): the next person to sign in
 * on this browser decides for themselves.
 */
export function resetNotificationSettings() {
  write(REMINDERS_KEY, null);
  write(TARGET_NOTIFIED_KEY, null);
  write(REMINDER_TIMES_KEY, null);
  useNotificationSettings.setState({
    remindersEnabled: false,
    reminderTimes: DEFAULT_REMINDER_TIMES,
  });
}

/** True the first time it is called for `isoDay` (the celebration shows once a day). */
export function claimTargetNotification(isoDay: string): boolean {
  if (read(TARGET_NOTIFIED_KEY) === isoDay) return false;
  write(TARGET_NOTIFIED_KEY, isoDay);
  return true;
}
