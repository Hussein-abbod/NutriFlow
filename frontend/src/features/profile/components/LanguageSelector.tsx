import { useTranslation } from 'react-i18next';
import { LANGUAGES, useLanguageStore } from '@/lib/i18n';
import styles from './SegmentedSetting.module.css';

/** English / العربية. Each name is written in its own language, so anyone can find theirs. */
export function LanguageSelector() {
  const { t } = useTranslation(['profile', 'common']);
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{t('settings.language')}</legend>
      <div className={styles.options}>
        {LANGUAGES.map((option) => (
          <label key={option} className={styles.option} lang={option}>
            <input
              type="radio"
              name="language"
              className="visually-hidden"
              value={option}
              checked={language === option}
              onChange={() => setLanguage(option)}
            />
            {t(`common:languages.${option}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
