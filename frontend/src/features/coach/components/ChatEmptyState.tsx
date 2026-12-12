import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import styles from './ChatEmptyState.module.css';

/** Shown in place of the conversation until the first message. */
export function ChatEmptyState() {
  const { t } = useTranslation('coach');
  return (
    <div className={styles.empty}>
      <span className={styles.badge} aria-hidden="true">
        <Icon name="chatBubbleOutline" size={40} />
      </span>
      <p className={styles.title}>{t('empty.title')}</p>
      <p className={styles.message}>{t('empty.message')}</p>
    </div>
  );
}
