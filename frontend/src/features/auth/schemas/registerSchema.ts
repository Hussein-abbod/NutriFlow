import { z } from 'zod';
import { translated } from '@/lib/i18n';
import { EMAIL_MAX_LENGTH, fullNameField, newPasswordField } from './fieldRules';

const INVALID_EMAIL = translated('auth:errors.emailInvalidShort');

/** step_welcome.dart validators + backend UserCreate limits. */
export const registerSchema = z
  .object({
    fullName: fullNameField,
    email: z
      .string()
      .trim()
      .min(1, translated('auth:errors.required'))
      .max(EMAIL_MAX_LENGTH, INVALID_EMAIL)
      .pipe(z.email(INVALID_EMAIL)),
    password: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    ...translated('auth:errors.passwordsMismatch'),
  });

export type RegisterFormValues = z.input<typeof registerSchema>;
export type RegisterFormOutput = z.output<typeof registerSchema>;
