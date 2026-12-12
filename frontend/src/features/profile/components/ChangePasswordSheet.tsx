import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { BottomSheet, PasswordField, showSnackbar } from '@/components';
import { usePasswordRulesHint } from '@/features/auth';
import { ApiError } from '@/lib/api';
import { reportFormError } from '@/lib/forms/reportFormError';
import { useChangePassword } from '../api/useProfileMutations';
import {
  changePasswordSchema,
  type ChangePasswordForm,
  type ChangePasswordValues,
} from '../schemas/changePasswordSchema';
import { SheetForm } from './SheetForm';

const EMPTY: ChangePasswordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

export interface ChangePasswordSheetProps {
  open: boolean;
  onClose: () => void;
}

/** Change Password (Flutter only showed the dialog; this one calls PUT /users/password). */
export function ChangePasswordSheet({ open, onClose }: ChangePasswordSheetProps) {
  const { t } = useTranslation('profile');
  return (
    <BottomSheet open={open} onClose={onClose} label={t('password.title')}>
      {open && <ChangePasswordForm onDone={onClose} />}
    </BottomSheet>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('profile');
  const passwordHint = usePasswordRulesHint();
  const changePassword = useChangePassword();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordForm, unknown, ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY,
  });

  const save = handleSubmit(({ currentPassword, newPassword }) =>
    changePassword.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          showSnackbar(t('password.saved'));
          onDone();
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 400) {
            setError('currentPassword', { type: 'server', message: error.message });
            return;
          }
          reportFormError(error, setError, {
            current_password: 'currentPassword',
            new_password: 'newPassword',
          });
        },
      },
    ),
  );

  return (
    <SheetForm
      title={t('password.title')}
      onSubmit={(event) => void save(event)}
      onCancel={onDone}
      saving={changePassword.isPending}
      savingLabel={t('password.saving')}
    >
      <PasswordField
        label={t('password.current')}
        autoComplete="current-password"
        dir="ltr"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <PasswordField
        label={t('password.new')}
        autoComplete="new-password"
        dir="ltr"
        helperText={passwordHint}
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <PasswordField
        label={t('password.confirm')}
        autoComplete="new-password"
        dir="ltr"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
    </SheetForm>
  );
}
