import { useTranslation } from 'react-i18next';
import logoUrl from '@/assets/logo.png';
import { Icon } from '@/components';
import styles from './FoodLogHeader.module.css';

/** Top bar of the food log: app logo + "NutriFlow" + notifications bell. */
export function FoodLogHeader() {
  const { t } = useTranslation(['foodLog', 'common']);
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <img src={logoUrl} alt="" width={36} height={36} className={styles.logo} />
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
