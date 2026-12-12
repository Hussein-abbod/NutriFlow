import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Icon } from '@/components';
import { stepFormId, STEP } from '../../constants';
import styles from './WelcomeBackStep.module.css';

export interface WelcomeBackStepProps {
  /** The user's name; `null` greets them with a generic word. */
  name: string | null;
  onContinue: () => void;
}

/** step_welcome.dart for a signed-in user: "Welcome back, <name>!" + Continue. */
export function WelcomeBackStep({ name, onContinue }: WelcomeBackStepProps) {
  const { t } = useTranslation(['onboarding', 'common']);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    onContinue();
  };
  return (
    <form id={stepFormId(STEP.welcome)} className={styles.welcome} onSubmit={onSubmit} noValidate>
      <div className={styles.badge}>
        <Icon name="wavingHand" size={48} />
      </div>
      <h1 className={styles.title} tabIndex={-1}>
        {t('welcome.greeting')}
        <br />
        {t('welcome.name', { name: name ?? t('welcome.fallbackName') })}
      </h1>
      <p className={styles.subtitle}>{t('welcome.subtitle')}</p>
      <Button type="submit" variant="light" className={styles.continue}>
        {t('common:actions.continue')}
      </Button>
    </form>
  );
}
