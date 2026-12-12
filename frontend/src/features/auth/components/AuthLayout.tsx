import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import logoUrl from '@/assets/logo.png';
import { StaggeredEntrance } from '@/components';
import { cn } from '@/lib/utils/cn';
import styles from './AuthLayout.module.css';
import { LanguageSwitch } from './LanguageSwitch';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  /** Shown above the brand (the onboarding progress on the sign-up screen). */
  top?: ReactNode;
  /** A shorter brand band, for screens with a longer form. */
  compact?: boolean;
  /** Entrance timing, `total` = 3 (brand, form, footer). */
  entranceMs: number;
  /** The form. */
  children: ReactNode;
  /** The link to the other auth screen. */
  footer: ReactNode;
}

const TITLE_ID = 'auth-title';

/**
 * Login and sign-up: a flat brand band (language switch, logo, name, tagline) above a
 * white sheet.
 */
export function AuthLayout({
  title,
  subtitle,
  top,
  compact = false,
  entranceMs,
  children,
  footer,
}: AuthLayoutProps) {
  const { t } = useTranslation(['auth', 'common']);
  const entrance = { total: 3, controllerMs: entranceMs };
  return (
    <main className={styles.screen}>
      {top}
      <div className={styles.topBar}>
        <LanguageSwitch />
      </div>
      <StaggeredEntrance index={0} {...entrance}>
        <header
          className={cn(
            styles.brand,
            compact && styles.compact,
            top !== undefined && styles.afterTop,
          )}
        >
          <img src={logoUrl} alt="" width={64} height={64} className={styles.logo} />
          <p className={styles.name}>{t('common:appName')}</p>
          {!compact && <p className={styles.tagline}>{t('splash.tagline')}</p>}
        </header>
      </StaggeredEntrance>

      <section className={styles.sheet} aria-labelledby={TITLE_ID}>
        <div className={styles.content}>
          <StaggeredEntrance index={1} {...entrance}>
            <h1 id={TITLE_ID} className={styles.title}>
              {title}
            </h1>
            <p className={styles.subtitle}>{subtitle}</p>
            {children}
          </StaggeredEntrance>
          <StaggeredEntrance index={2} {...entrance} className={styles.footer}>
            {footer}
          </StaggeredEntrance>
        </div>
      </section>
    </main>
  );
}
