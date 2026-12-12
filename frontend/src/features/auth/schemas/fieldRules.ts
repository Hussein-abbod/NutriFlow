import { z } from 'zod';
import { translated } from '@/lib/i18n';

/** Limits shared with the backend (backend/app/schemas/common.py). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // bcrypt uses at most 72 bytes
export const LOGIN_PASSWORD_MAX_LENGTH = 128;
export const FULL_NAME_MAX_LENGTH = 255;
export const EMAIL_MAX_LENGTH = 254;

export const utf8ByteLength = (value: string) => new TextEncoder().encode(value).length;

/** The name a user goes by (sign-up, profile): required, at most 255 characters. */
export const fullNameField = z
  .string()
  .trim()
  .min(1, translated('auth:errors.required'))
  .max(FULL_NAME_MAX_LENGTH, translated('auth:errors.maxLength', { count: FULL_NAME_MAX_LENGTH }));

/**
 * A password the user chooses (sign-up, password change). Same rules as the backend's
 * `NewPassword`: 8–72 characters, at most 72 UTF-8 bytes (bcrypt), a letter and a number,
 * no space at either end.
 */
export const newPasswordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, translated('auth:errors.passwordMin', { count: PASSWORD_MIN_LENGTH }))
  .max(PASSWORD_MAX_LENGTH, translated('auth:errors.maxLength', { count: PASSWORD_MAX_LENGTH }))
  .refine(
    (value) => utf8ByteLength(value) <= PASSWORD_MAX_LENGTH,
    translated('auth:errors.passwordTooLong'),
  )
  .refine(
    (value) => /\p{L}/u.test(value) && /\p{Nd}/u.test(value),
    translated('auth:errors.passwordLetterAndNumber'),
  )
  .refine((value) => value.trim() === value, translated('auth:errors.passwordSpaces'));
