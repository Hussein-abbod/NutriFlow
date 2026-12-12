import { useTranslation } from 'react-i18next';
import styles from './DashboardHeader.module.css';

/** Flat header shared with the food log: small "Dashboard" label over "Today's Overview". */
export function DashboardHeader() {
  const { t } = useTranslation('dashboard');
  return (
    <header className={styles.header}>
      <p className={styles.eyebrow}>{t('header.eyebrow')}</p>
      <h1 className={styles.title}>{t('header.title')}</h1>
    </header>
  );
}
