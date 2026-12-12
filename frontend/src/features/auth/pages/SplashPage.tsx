import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components';
import { LogoBadge } from '../components/LogoBadge';
import { SPLASH_MIN_DURATION_MS, useSessionBootstrap } from '../hooks/useSessionBootstrap';
import { hasSeenSplash, markSplashSeen } from '../model/splashSeen';
import styles from './SplashPage.module.css';

export interface SplashPageProps {
  minDurationMs?: number;
}

/**
 * splash_screen.dart: animated logo + title while the session is restored. Only on the first
 * open of the tab; after a refresh the session is restored behind a plain screen, with no wait.
 */
export function SplashPage({ minDurationMs = SPLASH_MIN_DURATION_MS }: SplashPageProps) {
  const { t } = useTranslation(['auth', 'common']);
  const [quiet] = useState(hasSeenSplash);
  useSessionBootstrap(quiet ? 0 : minDurationMs);
  useEffect(markSplashSeen, []);

  if (quiet) {
    return <main className={styles.restoring} aria-busy="true" aria-label={t('splash.loading')} />;
  }

  return (
    <main className={styles.splash} aria-busy="true">
      <div className={styles.logoStack}>
        <div className={styles.glowRing} aria-hidden="true" />
        <LogoBadge variant="splash" className={styles.logo} />
      </div>

      <div className={styles.titleGroup}>
        <h1 className={styles.appName}>{t('common:appName')}</h1>
        <p className={styles.tagline}>{t('splash.tagline')}</p>
      </div>

      <div className={styles.loader}>
        <Spinner
          size={32}
          strokeWidth={2.5}
          color="rgb(255 255 255 / 0.5)"
          label={t('splash.loading')}
        />
      </div>
    </main>
  );
}
