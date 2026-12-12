import { useTranslation } from 'react-i18next';
import { InstallAppRow } from './InstallAppRow';
import { LanguageSelector } from './LanguageSelector';
import { ReminderSwitch } from './ReminderSwitch';
import { SectionCard } from './SectionCard';
import { ThemeSelector } from './ThemeSelector';
import styles from './AppSettingsCard.module.css';

/** Language, theme, meal reminders (all stored on this device), install. */
export function AppSettingsCard() {
  const { t } = useTranslation('profile');
  return (
    <SectionCard title={t('settings.title')} icon="smartphone">
      <div className={styles.body}>
        <LanguageSelector />
        <ThemeSelector />
        <ReminderSwitch />
        <InstallAppRow />
      </div>
    </SectionCard>
  );
}
