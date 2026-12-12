import { useTranslation } from 'react-i18next';
import { PASSWORD_MIN_LENGTH } from '../schemas/fieldRules';

/** "At least 8 characters, with a letter and a number", under every new-password field. */
export function usePasswordRulesHint(): string {
  const { t } = useTranslation('auth');
  return t('passwordHint', { count: PASSWORD_MIN_LENGTH });
}
