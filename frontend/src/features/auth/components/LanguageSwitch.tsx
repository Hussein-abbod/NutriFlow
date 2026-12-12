import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { useLanguageStore } from '@/lib/i18n';
import styles from './LanguageSwitch.module.css';

/**
 * English ⇄ العربية before signing in. The button names the other language in that language,
 * so anyone can find theirs; the choice is remembered and the whole app follows it.
 */
export function LanguageSwitch() {
  const { t } = useTranslation(['auth', 'common']);
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const other = language === 'ar' ? 'en' : 'ar';
  const otherName = t(`common:languages.${other}`);

  return (
    <button
      type="button"
      className={styles.switch}
      aria-label={t('switchLanguage', { language: otherName })}
      onClick={() => setLanguage(other)}
    >
      <Icon name="language" size={18} />
      <span lang={other}>{otherName}</span>
    </button>
  );
}
