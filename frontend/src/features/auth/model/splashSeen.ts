/**
 * The splash plays once per browser tab (or app launch). A page refresh restores the session
 * without it. sessionStorage holds only this flag, never a token.
 */
const SPLASH_SEEN_KEY = 'nf_splash_seen';

export function hasSeenSplash(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSplashSeen(): void {
  try {
    window.sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
  } catch {
    // Storage blocked (private mode): the splash simply shows again next time.
  }
}
