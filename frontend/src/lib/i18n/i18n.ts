import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANGUAGE } from './languages';
import { ar, en, NAMESPACES } from './resources';

/** The app's single i18next instance. Translations are bundled, so it is ready synchronously. */
export const i18n = i18next.createInstance();

void i18n.use(initReactI18next).init({
  resources: { en, ar },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  ns: [...NAMESPACES],
  defaultNS: 'common',
  initAsync: false,
  // React escapes every string it renders; translations never go through innerHTML.
  interpolation: { escapeValue: false },
  returnNull: false,
});
