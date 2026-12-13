import { nextOccurrence } from './nextOccurrence';
import type {
  AppNotification,
  DailyReminder,
  NotificationAdapter,
  NotificationPermissionState,
} from './types';

const ICON = '/icons/icon-192.png';

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

function permission(): NotificationPermissionState {
  return supported() ? Notification.permission : 'unsupported';
}

async function requestPermission(): Promise<NotificationPermissionState> {
  if (!supported()) return 'unsupported';
  return Notification.requestPermission();
}

/**
 * Android Chrome only allows notifications through the service worker (`new Notification`
 * throws there); without a worker (dev server, old browsers) the constructor is used.
 */
async function show({ title, body, tag }: AppNotification): Promise<void> {
  if (permission() !== 'granted') return;
  // `serviceWorker` is missing outside secure contexts (plain http on a LAN address).
  const registration =
    'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (registration) {
    await registration.showNotification(title, { body, tag, icon: ICON, badge: ICON });
    return;
  }
  new Notification(title, { body, tag, icon: ICON });
}

/** How often the clock is checked while reminders are on (background tabs: about once a minute). */
const CHECK_EVERY_MS = 30_000;
/** A reminder found late (device asleep, tab frozen) still shows up to this late; older is skipped. */
const LATE_LIMIT_MS = 60 * 60_000;

interface ArmedReminder {
  reminder: DailyReminder;
  /** Wall-clock time (ms) it is due next. */
  dueAt: number;
}

let armed: ArmedReminder[] = [];
let ticker: ReturnType<typeof setInterval> | null = null;

/**
 * Shows the reminders whose time has come, once each, and moves them to their next day.
 * Compares the real clock instead of trusting one long timer, which drifts or stops while the
 * device sleeps and can fire a moment early (which used to show the same reminder twice).
 */
function showDueReminders() {
  const now = Date.now();
  for (const entry of armed) {
    if (now < entry.dueAt) continue;
    if (now - entry.dueAt <= LATE_LIMIT_MS) void show(entry.reminder);
    entry.dueAt = nextOccurrence(new Date(now), entry.reminder.hour, entry.reminder.minute).getTime();
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') showDueReminders();
}

function cancelDailyReminders() {
  if (ticker !== null) clearInterval(ticker);
  ticker = null;
  armed = [];
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

function scheduleDailyReminders(reminders: readonly DailyReminder[]) {
  cancelDailyReminders();
  const now = new Date();
  armed = reminders.map((reminder) => ({
    reminder,
    dueAt: nextOccurrence(now, reminder.hour, reminder.minute).getTime(),
  }));
  if (armed.length === 0) return;
  ticker = setInterval(showDueReminders, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', onVisibilityChange);
}

export const webNotifications: NotificationAdapter = {
  permission,
  requestPermission,
  show,
  scheduleDailyReminders,
  cancelDailyReminders,
};
