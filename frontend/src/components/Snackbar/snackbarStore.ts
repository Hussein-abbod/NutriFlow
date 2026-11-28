import { create } from 'zustand';

/** default: something worked · info: neutral notice · error: something failed. */
export type SnackbarTone = 'default' | 'info' | 'error';

/** How long a toast stays (hovering or focusing it pauses the countdown). */
export const SNACKBAR_DURATION_MS = 5000;
/** Length of the slide-out; matches `--duration-fast` used by the exit animation. */
export const SNACKBAR_EXIT_MS = 200;

export interface SnackbarMessage {
  id: number;
  message: string;
  tone: SnackbarTone;
  durationMs: number;
}

interface SnackbarState {
  current: SnackbarMessage | null;
  /** The current message is sliding out; it is removed when the animation ends. */
  leaving: boolean;
  show: (message: string, tone?: SnackbarTone, durationMs?: number) => void;
  /** Slide the current message out (timer ran out, or the user closed it). */
  hide: () => void;
  /** Remove the current message at once. */
  dismiss: () => void;
}

let nextId = 1;

/** One snackbar at a time, newest replaces the old one (ScaffoldMessenger behaviour). */
export const useSnackbarStore = create<SnackbarState>((set) => ({
  current: null,
  leaving: false,
  show: (message, tone = 'default', durationMs = SNACKBAR_DURATION_MS) =>
    set({ current: { id: nextId++, message, tone, durationMs }, leaving: false }),
  hide: () => set((state) => (state.current ? { leaving: true } : state)),
  dismiss: () => set({ current: null, leaving: false }),
}));

export const showSnackbar = (message: string, tone?: SnackbarTone, durationMs?: number) =>
  useSnackbarStore.getState().show(message, tone, durationMs);
