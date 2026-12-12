import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { useSnackbarStore } from '@/components/Snackbar/snackbarStore';
import { useSessionStore } from '@/features/auth/store/sessionStore';
import { useAdviceStore } from '@/features/food-log/store/adviceStore';
import { useTextSearchSession } from '@/features/food-log/store/textSearchSession';
import { useOnboardingStore } from '@/features/onboarding/store/onboardingStore';
import { tokenStore } from '@/lib/api';
import { useLanguageStore } from '@/lib/i18n';
import { useNotificationSettings } from '@/lib/notifications/notificationSettings';
import { DEFAULT_REMINDER_TIMES } from '@/lib/notifications/reminderTimes';
import { useThemeStore } from '@/lib/theme';
import { server } from './server';

// jsdom gaps. Reduced motion is "on" so JS animations (count-ups, chart bars) settle at once.
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  value: (query: string) => ({
    matches: query.includes('prefers-reduced-motion: reduce'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
});
window.scrollTo = () => {};
Element.prototype.scrollTo = () => {};
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  tokenStore.clear();
  useSessionStore.setState({ status: 'unknown' });
  useSnackbarStore.setState({ current: null });
  useOnboardingStore.setState({ userId: null, drafts: null, completed: false });
  useAdviceStore.setState({ lastSubmittedLog: null });
  useTextSearchSession.getState().clear();
  useNotificationSettings.setState({
    remindersEnabled: false,
    promptDismissed: false,
    reminderTimes: DEFAULT_REMINDER_TIMES,
  });
  useThemeStore.setState({ preference: 'system' });
  useLanguageStore.getState().setLanguage('en');
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterAll(() => server.close());
