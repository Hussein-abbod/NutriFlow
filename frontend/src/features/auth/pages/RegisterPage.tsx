import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, PasswordField, TextField } from '@/components';
import {
  OnboardingStepIndicator,
  ONBOARDING_STEP_COUNT,
  startAfterSignUp,
} from '@/features/onboarding';
import { reportFormError } from '@/lib/forms/reportFormError';
import { useRegister } from '../api/useAuthMutations';
import { AuthLayout } from '../components/AuthLayout';
import { AuthSwitchLink } from '../components/AuthSwitchLink';
import { usePasswordRulesHint } from '../hooks/usePasswordRulesHint';
import { paths } from '../routing';
import {
  registerSchema,
  type RegisterFormOutput,
  type RegisterFormValues,
} from '../schemas/registerSchema';
import styles from './AuthScreen.module.css';

/** onboarding/step_welcome.dart — "Create Account", step 1 of the onboarding flow. */
export function RegisterPage() {
  const { t } = useTranslation('auth');
  const passwordHint = usePasswordRulesHint();
  // Like Flutter, a successful sign-up moves straight on to "Basic Information".
  const signUp = useRegister({ onRegistered: startAfterSignUp });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues, unknown, RegisterFormOutput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(({ fullName, email, password }) => {
    signUp.mutate(
      { full_name: fullName, email, password },
      {
        onError: (error) =>
          reportFormError(error, setError, {
            full_name: 'fullName',
            email: 'email',
            password: 'password',
          }),
      },
    );
  });

  return (
    <AuthLayout
      title={t('register.title')}
      subtitle={t('register.subtitle')}
      top={<OnboardingStepIndicator current={0} total={ONBOARDING_STEP_COUNT} />}
      compact
      entranceMs={900}
      footer={
        <AuthSwitchLink
          prompt={t('register.haveAccount')}
          action={t('register.login')}
          to={paths.login}
        />
      }
    >
      <form
        className={styles.form}
        onSubmit={onSubmit}
        noValidate
        aria-label={t('register.formLabel')}
      >
        <TextField
          label={t('fields.fullName')}
          icon="personOutline"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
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
          autoComplete="new-password"
          dir="ltr"
          helperText={passwordHint}
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label={t('fields.confirmPassword')}
          autoComplete="new-password"
          dir="ltr"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button
          type="submit"
          fullWidth
          className={styles.submit}
          loading={signUp.isPending}
          loadingLabel={t('register.submitting')}
        >
          {t('register.submit')}
        </Button>
      </form>
    </AuthLayout>
  );
}
