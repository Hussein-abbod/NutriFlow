import { z } from 'zod';
import { translated } from '@/lib/i18n';
import { EMAIL_MAX_LENGTH, LOGIN_PASSWORD_MAX_LENGTH } from './fieldRules';

const INVALID_EMAIL = translated('auth:errors.emailInvalid');

/** login_screen.dart validators + backend UserLogin limits. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, INVALID_EMAIL)
    .max(EMAIL_MAX_LENGTH, INVALID_EMAIL)
    .pipe(z.email(INVALID_EMAIL)),
  password: z
    .string()
    .min(1, translated('auth:errors.passwordRequired'))
    .max(LOGIN_PASSWORD_MAX_LENGTH, translated('auth:errors.passwordTooLong')),
});

export type LoginFormValues = z.input<typeof loginSchema>;
export type LoginFormOutput = z.output<typeof loginSchema>;
