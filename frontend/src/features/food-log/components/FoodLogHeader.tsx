import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import styles from './FoodLogHeader.module.css';

/** Top bar of food_log_tab.dart: initial avatar + "NutriFlow" + notifications bell. */
export function FoodLogHeader({ fullName }: { fullName: string | null | undefined }) {
  const { t } = useTranslation(['foodLog', 'common']);
  const firstName = fullName?.trim().split(/\s+/)[0] ?? '';
  const initial = firstName.charAt(0).toUpperCase() || t('header.initialFallback');
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.avatar} aria-hidden="true">
          {initial}
        </span>
        <h1 className={styles.title}>
          {t('common:appName')}
          <span className="visually-hidden"> {t('header.foodLog')}</span>
        </h1>
      </div>
      {/* Decorative, as in Flutter (its button did nothing); reminders are set in Profile. */}
      <Icon name="notificationsOutlined" className={styles.bell} />
    </header>
  );
}
