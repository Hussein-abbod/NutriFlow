import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { unitLabel } from './units';

describe('unitLabel', () => {
  it('keeps the stored units in English', () => {
    expect(unitLabel('g')).toBe('g');
    expect(unitLabel('large egg')).toBe('large egg');
  });

  it('translates metric and everyday portion units in Arabic, in any case', () => {
    useLanguageStore.getState().setLanguage('ar');
    expect(unitLabel('g')).toBe('غ');
    expect(unitLabel('ml')).toBe('مل');
    expect(unitLabel('Cup')).toBe('كوب');
    expect(unitLabel('large egg')).toBe('بيضة كبيرة');
    expect(unitLabel('L')).toBe('لتر');
  });

  it('shows catalog portions it does not know as stored', () => {
    useLanguageStore.getState().setLanguage('ar');
    expect(unitLabel('1 cup, chopped')).toBe('1 cup, chopped');
  });
});
