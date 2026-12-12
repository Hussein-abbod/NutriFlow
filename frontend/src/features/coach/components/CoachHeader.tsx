import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { CoachAvatar } from './CoachAvatar';
import styles from './CoachHeader.module.css';

export interface CoachHeaderProps {
  onNewChat: () => void;
  newChatDisabled: boolean;
}

/** Header of coach_ai_tab.dart: robot badge, title, subtitle and the "New Chat" pill. */
export function CoachHeader({ onNewChat, newChatDisabled }: CoachHeaderProps) {
  const { t } = useTranslation('coach');
  return (
    <header className={styles.header}>
      <CoachAvatar kind="coach" size="large" />
      <div className={styles.titles}>
        <h1 className={styles.title}>{t('header.title')}</h1>
        <p className={styles.subtitle}>{t('header.subtitle')}</p>
      </div>
      <button
        type="button"
        className={styles.newChat}
        onClick={onNewChat}
        disabled={newChatDisabled}
      >
        <span className={styles.pill}>
          <Icon name="refresh" size={14} />
          {t('header.newChat')}
        </span>
      </button>
    </header>
  );
}
