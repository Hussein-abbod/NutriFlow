import { create } from 'zustand';
import { i18n } from './i18n';
import { browserLanguage, directionOf, isLanguage, type Language } from './languages';

const STORAGE_KEY = 'nutriflow.language';

/** A display preference only (never anything sensitive), so localStorage is fine. */
function readStoredLanguage(): Language | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLanguage(stored) ? stored : null;
  } catch {
    return null; // storage blocked (private mode, settings)
  }
}

function storeLanguage(language: Language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not remembered across visits; the choice still applies now.
  }
}

/** Switch the texts, and the page's `lang` / `dir` (the Arabic font and RTL layout follow them). */
function applyLanguage(language: Language) {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);
}

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageState>((set) => ({
  language: 'en',
  setLanguage: (language) => {
    storeLanguage(language);
    applyLanguage(language);
    set({ language });
  },
}));

/** Run once before the first render: the saved choice, else the browser's language. */
export function initLanguage() {
  const language = readStoredLanguage() ?? browserLanguage();
  useLanguageStore.setState({ language });
  applyLanguage(language);
}

/** The current language, for code outside React (API headers, formatters). */
export function currentLanguage(): Language {
  return useLanguageStore.getState().language;
}
