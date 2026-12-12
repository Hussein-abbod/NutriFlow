import { z } from 'zod';
import { newPasswordField } from '@/features/auth';
import { translated } from '@/lib/i18n';

/** backend: schemas.common.ExistingPassword */
const CURRENT_PASSWORD_MAX_LENGTH = 128;

/** Change password (PUT /users/password): current password + a new one, typed twice. */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, translated('profile:errors.currentPasswordRequired'))
      .max(CURRENT_PASSWORD_MAX_LENGTH, translated('auth:errors.passwordTooLong')),
    newPassword: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    ...translated('profile:errors.passwordMustDiffer'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    ...translated('auth:errors.passwordsMismatch'),
  });

export type ChangePasswordForm = z.input<typeof changePasswordSchema>;
export type ChangePasswordValues = z.output<typeof changePasswordSchema>;
