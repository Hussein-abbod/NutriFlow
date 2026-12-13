import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNotificationSettings } from '@/lib/notifications';
import { ReminderSwitch } from './ReminderSwitch';

beforeEach(() => {
  vi.stubGlobal('Notification', { permission: 'granted' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ReminderSwitch', () => {
  it('lets the user pick the time of each meal reminder once reminders are on', async () => {
    const userEvents = userEvent.setup();
    render(<ReminderSwitch />);
    expect(screen.queryByLabelText('Breakfast')).not.toBeInTheDocument();

    await userEvents.click(screen.getByRole('switch', { name: 'Meal reminders' }));
    expect(screen.getByRole('group', { name: 'Remind me at' })).toBeInTheDocument();
    const lunch = screen.getByLabelText('Lunch');
    expect(lunch).toHaveValue('14:00');

    fireEvent.change(lunch, { target: { value: '12:30' } });
    expect(useNotificationSettings.getState().reminderTimes.lunch).toBe('12:30');
    expect(screen.getByRole('switch', { name: 'Meal reminders' })).toHaveAccessibleDescription(
      /12:30/,
    );
  });

  it('hides the times while reminders are off', async () => {
    useNotificationSettings.setState({ remindersEnabled: true });
    const userEvents = userEvent.setup();
    render(<ReminderSwitch />);
    await userEvents.click(screen.getByRole('button', { name: 'Reminder times' }));
    expect(screen.getByLabelText('Dinner')).toHaveValue('20:00');

    await userEvents.click(screen.getByRole('switch', { name: 'Meal reminders' }));
    expect(screen.queryByLabelText('Dinner')).not.toBeInTheDocument();
  });

  it('folds the times away behind an arrow and opens them again', async () => {
    useNotificationSettings.setState({ remindersEnabled: true });
    const userEvents = userEvent.setup();
    render(<ReminderSwitch />);
    const arrow = screen.getByRole('button', { name: 'Reminder times' });
    expect(arrow).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Breakfast')).not.toBeInTheDocument();

    await userEvents.click(arrow);
    expect(arrow).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Breakfast')).toHaveValue('08:00');

    await userEvents.click(arrow);
    expect(arrow).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Breakfast')).not.toBeInTheDocument();
  });
});
