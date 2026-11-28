import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SnackbarHost } from './SnackbarHost';
import {
  showSnackbar,
  SNACKBAR_DURATION_MS,
  SNACKBAR_EXIT_MS,
  useSnackbarStore,
} from './snackbarStore';

describe('SnackbarHost', () => {
  afterEach(() => {
    vi.useRealTimers();
    act(() => useSnackbarStore.getState().dismiss());
  });

  it('shows error messages as alerts', () => {
    render(<SnackbarHost />);
    act(() => showSnackbar('Invalid email or password.', 'error'));
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password.');
  });

  it('shows neutral messages as status, then slides them out after 5 s', () => {
    vi.useFakeTimers();
    render(<SnackbarHost />);
    act(() => showSnackbar('Saved'));
    expect(screen.getByRole('status')).toHaveTextContent('Saved');

    act(() => vi.advanceTimersByTime(SNACKBAR_DURATION_MS));
    expect(screen.getByRole('status')).toHaveClass('leaving');
    act(() => vi.advanceTimersByTime(SNACKBAR_EXIT_MS));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('can be shown for a shorter time', () => {
    vi.useFakeTimers();
    render(<SnackbarHost />);
    act(() => showSnackbar('Rice added', 'default', 1000));
    act(() => vi.advanceTimersByTime(999));
    expect(screen.getByRole('status')).not.toHaveClass('leaving');
    act(() => vi.advanceTimersByTime(1));
    act(() => vi.advanceTimersByTime(SNACKBAR_EXIT_MS));
    expect(screen.queryByText('Rice added')).not.toBeInTheDocument();
  });

  it('closes with the Dismiss button', () => {
    vi.useFakeTimers();
    render(<SnackbarHost />);
    act(() => showSnackbar('Profile updated successfully'));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByRole('status')).toHaveClass('leaving');
    act(() => vi.advanceTimersByTime(SNACKBAR_EXIT_MS));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('pauses the countdown while hovered and resumes with the time left', () => {
    vi.useFakeTimers();
    render(<SnackbarHost />);
    act(() => showSnackbar('Allergies updated'));
    act(() => vi.advanceTimersByTime(1000));

    fireEvent.pointerEnter(screen.getByRole('status'));
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('status')).not.toHaveClass('leaving');

    fireEvent.pointerLeave(screen.getByRole('status'));
    act(() => vi.advanceTimersByTime(SNACKBAR_DURATION_MS - 1001));
    expect(screen.getByRole('status')).not.toHaveClass('leaving');
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveClass('leaving');
  });

  it('starts a fresh countdown for the next message after one was closed while focused', () => {
    vi.useFakeTimers();
    render(<SnackbarHost />);
    act(() => showSnackbar('First'));
    const close = screen.getByRole('button', { name: 'Dismiss' });
    act(() => close.focus());
    fireEvent.click(close);
    act(() => vi.advanceTimersByTime(SNACKBAR_EXIT_MS));

    act(() => showSnackbar('Second'));
    act(() => vi.advanceTimersByTime(SNACKBAR_DURATION_MS));
    act(() => vi.advanceTimersByTime(SNACKBAR_EXIT_MS));
    expect(screen.queryByText('Second')).not.toBeInTheDocument();
  });

  it('replaces the current message with the newest one', () => {
    render(<SnackbarHost />);
    act(() => showSnackbar('First'));
    act(() => showSnackbar('Second'));
    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
  });
});
