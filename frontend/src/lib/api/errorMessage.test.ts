import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { ApiError } from './ApiError';
import { getErrorMessage } from './errorMessage';

describe('getErrorMessage', () => {
  it('uses the backend message of an ApiError', () => {
    const error = new ApiError('No active goal found', { status: 404, kind: 'http' });
    expect(getErrorMessage(error)).toBe('No active goal found');
  });

  it('never shows the text of unexpected errors', () => {
    expect(getErrorMessage(new TypeError('x is undefined'))).toBe(
      'Something went wrong. Please try again.',
    );
    expect(getErrorMessage('boom')).toBe('Something went wrong. Please try again.');
  });

  it('writes its own messages in the current language', () => {
    useLanguageStore.getState().setLanguage('ar');
    expect(getErrorMessage('boom')).toBe('حدث خطأ ما. حاول مرة أخرى.');
    expect(ApiError.network().message).toBe(
      'تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.',
    );
  });
});
