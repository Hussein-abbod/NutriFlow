import { i18n } from '@/lib/i18n';
import { ApiError } from './ApiError';

/** "Something went wrong", in the current language. */
export const unknownErrorMessage = () => i18n.t('errors.unknown');

/** A message that is safe to show the user (only ApiError messages come from our backend). */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : unknownErrorMessage();
}
