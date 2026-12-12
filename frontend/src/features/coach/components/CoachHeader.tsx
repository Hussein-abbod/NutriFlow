import { useTranslation } from 'react-i18next';
import { CoachAvatar } from './CoachAvatar';
import styles from './CoachHeader.module.css';

export interface CoachHeaderProps {
  onNewChat: () => void;
  newChatDisabled: boolean;
}

/** App bar of the coach tab: round robot avatar, title and subtitle next to it, "New chat" at the end. */
export function CoachHeader({ onNewChat, newChatDisabled }: CoachHeaderProps) {
  const { t } = useTranslation('coach');
  return (
    <header className={styles.header}>
      <CoachAvatar kind="coach" size="header" />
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
        {t('header.newChat')}
      </button>
    </header>
  );
}
