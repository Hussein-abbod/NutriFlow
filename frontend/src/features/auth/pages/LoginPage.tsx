import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, PasswordField, TextField } from '@/components';
import { reportFormError } from '@/lib/forms/reportFormError';
import { useLogin } from '../api/useAuthMutations';
import { AuthLayout } from '../components/AuthLayout';
import { AuthSwitchLink } from '../components/AuthSwitchLink';
import { paths } from '../routing';
import { loginSchema, type LoginFormOutput, type LoginFormValues } from '../schemas/loginSchema';
import styles from './AuthScreen.module.css';

/**
 * Login. On success the route guard sends the user to onboarding or home.
 */
export function LoginPage() {
  const { t } = useTranslation('auth');
  const login = useLogin();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues, unknown, LoginFormOutput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onError: (error) =>
        reportFormError(error, setError, { email: 'email', password: 'password' }),
    }),
  );

  return (
    <AuthLayout
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      entranceMs={1000}
      footer={
        <AuthSwitchLink
          prompt={t('login.noAccount')}
          action={t('login.signUp')}
          to={paths.register}
        />
      }
    >
      <form
        className={styles.form}
        onSubmit={onSubmit}
        noValidate
        aria-label={t('login.formLabel')}
      >
        <TextField
          label={t('fields.email')}
          icon="emailOutlined"
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label={t('fields.password')}
          autoComplete="current-password"
          dir="ltr"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button
          type="submit"
          fullWidth
          className={styles.submit}
          loading={login.isPending}
          loadingLabel={t('login.submitting')}
        >
          {t('login.submit')}
        </Button>
      </form>
    </AuthLayout>
  );
}
