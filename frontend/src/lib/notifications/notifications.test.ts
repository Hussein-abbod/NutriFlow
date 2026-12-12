import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import type { NotificationPermissionState } from '@/lib/platform/notifications';
import { dailyReminders, reminderTimesLabel, targetReachedNotification } from './messages';
import { resetNotificationSettings, useNotificationSettings } from './notificationSettings';
import { DEFAULT_REMINDER_TIMES, parseReminderTimes } from './reminderTimes';
import { notifyTargetReached } from './notifyTargetReached';
import { useMealReminders } from './useMealReminders';
import { useReminderSettings } from './useReminderSettings';

const adapter = vi.hoisted(() => {
  const fake = {
    state: 'default' as NotificationPermissionState,
    answer: 'granted' as NotificationPermissionState,
    permission: vi.fn(() => fake.state),
    requestPermission: vi.fn(async () => {
      fake.state = fake.answer;
      return fake.answer;
    }),
    show: vi.fn(async () => undefined),
    scheduleDailyReminders: vi.fn(),
    cancelDailyReminders: vi.fn(),
  };
  return fake;
});

vi.mock('@/lib/platform/notifications', () => ({ notifications: adapter }));

beforeEach(() => {
  adapter.state = 'default';
  adapter.answer = 'granted';
});

afterEach(() => {
  window.localStorage.clear();
  useNotificationSettings.setState({
    remindersEnabled: false,
    promptDismissed: false,
    reminderTimes: DEFAULT_REMINDER_TIMES,
  });
});

describe('useReminderSettings', () => {
  it('asks for permission and turns reminders on', async () => {
    const { result } = renderHook(() => useReminderSettings());
    expect(result.current.status).toBe('off');

    let status = '';
    await act(async () => {
      status = await result.current.enable();
    });
    expect(status).toBe('on');
    expect(result.current.status).toBe('on');
    expect(adapter.requestPermission).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('nutriflow.reminders')).toBe('on');

    act(() => result.current.disable());
    expect(result.current.status).toBe('off');
    expect(window.localStorage.getItem('nutriflow.reminders')).toBeNull();
  });

  it('reports a refused permission as blocked and stays off', async () => {
    adapter.answer = 'denied';
    const { result } = renderHook(() => useReminderSettings());
    await act(async () => {
      expect(await result.current.enable()).toBe('blocked');
    });
    expect(result.current.status).toBe('blocked');
    expect(useNotificationSettings.getState().remindersEnabled).toBe(false);
  });

  it('knows when the browser cannot notify at all', () => {
    adapter.state = 'unsupported';
    const { result } = renderHook(() => useReminderSettings());
    expect(result.current.status).toBe('unsupported');
  });
});

describe('useMealReminders', () => {
  it('schedules the three daily reminders while enabled and cancels them on unmount', () => {
    adapter.state = 'granted';
    useNotificationSettings.setState({ remindersEnabled: true });
    const { unmount } = renderHook(() => useMealReminders());
    expect(adapter.scheduleDailyReminders).toHaveBeenCalledWith(
      dailyReminders(DEFAULT_REMINDER_TIMES),
    );
    unmount();
    expect(adapter.cancelDailyReminders).toHaveBeenCalled();
  });

  it('schedules the reminders again at the times the user picks', () => {
    adapter.state = 'granted';
    useNotificationSettings.setState({ remindersEnabled: true });
    renderHook(() => useMealReminders());
    act(() => useNotificationSettings.getState().setReminderTime('lunch', '12:30'));

    expect(adapter.scheduleDailyReminders).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ tag: 'reminder-breakfast', hour: 8, minute: 0 }),
        expect.objectContaining({ tag: 'reminder-lunch', hour: 12, minute: 30 }),
        expect.objectContaining({ tag: 'reminder-dinner', hour: 20, minute: 0 }),
      ]),
    );
  });

  it('schedules nothing without permission', () => {
    adapter.state = 'denied';
    useNotificationSettings.setState({ remindersEnabled: true });
    renderHook(() => useMealReminders());
    expect(adapter.scheduleDailyReminders).not.toHaveBeenCalled();
  });
});

describe('notifyTargetReached', () => {
  beforeEach(() => {
    adapter.state = 'granted';
    useNotificationSettings.setState({ remindersEnabled: true });
  });

  it('celebrates once per day when the target is reached', () => {
    notifyTargetReached(1999, 2000, '2026-11-24');
    expect(adapter.show).not.toHaveBeenCalled();
    notifyTargetReached(2000, 2000, '2026-11-24');
    notifyTargetReached(2400, 2000, '2026-11-24');
    expect(adapter.show).toHaveBeenCalledTimes(1);
    expect(adapter.show).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Target Reached!' }),
    );
    notifyTargetReached(2100, 2000, '2026-11-25');
    expect(adapter.show).toHaveBeenCalledTimes(2);
  });

  it('stays quiet when reminders are off', () => {
    useNotificationSettings.setState({ remindersEnabled: false });
    notifyTargetReached(2500, 2000, '2026-11-24');
    expect(adapter.show).not.toHaveBeenCalled();
  });
});

describe('reminderTimesLabel', () => {
  it('lists the three reminder times', () => {
    expect(reminderTimesLabel(DEFAULT_REMINDER_TIMES, 'en-GB')).toBe('8:00, 14:00 and 20:00');
    expect(
      reminderTimesLabel({ breakfast: '07:15', lunch: '13:00', dinner: '19:45' }, 'en-GB'),
    ).toBe('7:15, 13:00 and 19:45');
  });

  it('joins the times in Arabic', () => {
    expect(reminderTimesLabel(DEFAULT_REMINDER_TIMES, 'ar-u-nu-latn')).toMatch(/ و/);
  });
});

describe('reminder times', () => {
  it('remembers a valid time on this device and ignores an emptied field', () => {
    const { setReminderTime } = useNotificationSettings.getState();
    setReminderTime('breakfast', '06:45');
    setReminderTime('dinner', '');
    setReminderTime('dinner', '25:00');

    expect(useNotificationSettings.getState().reminderTimes).toEqual({
      ...DEFAULT_REMINDER_TIMES,
      breakfast: '06:45',
    });
    expect(parseReminderTimes(window.localStorage.getItem('nutriflow.reminderTimes'))).toEqual({
      ...DEFAULT_REMINDER_TIMES,
      breakfast: '06:45',
    });
  });

  it('falls back to the default for missing or broken stored times', () => {
    expect(parseReminderTimes(null)).toEqual(DEFAULT_REMINDER_TIMES);
    expect(parseReminderTimes('not json')).toEqual(DEFAULT_REMINDER_TIMES);
    expect(parseReminderTimes('{"lunch":"12:00","dinner":"9pm"}')).toEqual({
      ...DEFAULT_REMINDER_TIMES,
      lunch: '12:00',
    });
  });

  it('go back to the defaults on logout', () => {
    useNotificationSettings.getState().setReminderTime('lunch', '12:00');
    resetNotificationSettings();
    expect(useNotificationSettings.getState().reminderTimes).toEqual(DEFAULT_REMINDER_TIMES);
    expect(window.localStorage.getItem('nutriflow.reminderTimes')).toBeNull();
  });
});

describe('notification texts', () => {
  it('follow the language and reschedule the reminders when it changes', () => {
    adapter.state = 'granted';
    useNotificationSettings.setState({ remindersEnabled: true });
    renderHook(() => useMealReminders());
    act(() => useLanguageStore.getState().setLanguage('ar'));

    expect(adapter.scheduleDailyReminders).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.objectContaining({ title: 'صباح الخير!' })]),
    );
    expect(targetReachedNotification().title).toBe('بلغت هدفك!');
  });
});
