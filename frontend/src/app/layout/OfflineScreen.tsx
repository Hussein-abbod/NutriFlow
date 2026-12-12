import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Icon } from '@/components';
import { useSessionStore } from '@/features/auth';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import styles from './OfflineScreen.module.css';

/**
 * Shown when the session could not be restored because the server was out of reach. The
 * app shell itself works offline (service worker); the data does not. Retries by itself
 * when the connection comes back.
 */
export function OfflineScreen() {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const retryRestore = useSessionStore((state) => state.retryRestore);

  useEffect(() => {
    window.addEventListener('online', retryRestore);
    return () => window.removeEventListener('online', retryRestore);
  }, [retryRestore]);

  return (
    <main className={styles.screen}>
      <span className={styles.badge} aria-hidden="true">
        <Icon name="cloudOff" size={40} />
      </span>
      <h1 className={styles.title}>
        {t(online ? 'connection.unreachableTitle' : 'connection.offlineTitle')}
      </h1>
      <p className={styles.message}>
        {t(online ? 'connection.unreachableMessage' : 'connection.offlineMessage')}
      </p>
      <Button
        variant="primary"
        leadingIcon={<Icon name="refresh" size={20} />}
        onClick={retryRestore}
      >
        {t('actions.retry')}
      </Button>
    </main>
  );
}
