import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { i18n } from './i18n';
import { browserLanguage, intlLocaleOf } from './languages';
import { currentLanguage, initLanguage, useLanguageStore } from './languageStore';
import { translated } from './translated';

const html = document.documentElement;

function preferBrowserLanguages(languages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
}

describe('language', () => {
  afterEach(() => vi.restoreAllMocks());

  it('switches the texts, the page direction and remembers the choice', () => {
    useLanguageStore.getState().setLanguage('ar');

    expect(currentLanguage()).toBe('ar');
    expect(i18n.language).toBe('ar');
    expect(html).toHaveAttribute('lang', 'ar');
    expect(html).toHaveAttribute('dir', 'rtl');
    expect(window.localStorage.getItem('nutriflow.language')).toBe('ar');
  });

  it('starts with the saved language', () => {
    window.localStorage.setItem('nutriflow.language', 'ar');
    preferBrowserLanguages(['en-GB']);
    initLanguage();
    expect(currentLanguage()).toBe('ar');
  });

  it("starts with the browser's language on a first visit", () => {
    preferBrowserLanguages(['ar-SA', 'en']);
    initLanguage();
    expect(currentLanguage()).toBe('ar');
    expect(html).toHaveAttribute('dir', 'rtl');
  });

  it('falls back to English for a language the app does not have', () => {
    preferBrowserLanguages(['fr-FR']);
    expect(browserLanguage()).toBe('en');
  });

  it('ignores a saved value that is not a language', () => {
    window.localStorage.setItem('nutriflow.language', 'klingon');
    preferBrowserLanguages(['en-US']);
    initLanguage();
    expect(currentLanguage()).toBe('en');
  });

  it('keeps Western digits in Arabic number formats', () => {
    expect(new Intl.NumberFormat(intlLocaleOf('ar')).format(1250)).toMatch(/1.?250/);
  });

  it('translates zod errors in the language of the moment they are shown', () => {
    const schema = z.string().min(1, translated('profile:settings.language'));
    expect(schema.safeParse('').error?.issues[0]?.message).toBe('Language');

    useLanguageStore.getState().setLanguage('ar');
    expect(schema.safeParse('').error?.issues[0]?.message).toBe('اللغة');
  });
});
