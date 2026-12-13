import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { Icon } from '@/components';
import { useHeightVariable } from '@/hooks/useHeightVariable';
import { cn } from '@/lib/utils/cn';
import { APP_TABS } from '../router/tabs';
import styles from './BottomNav.module.css';

/**
 * The bottom navigation: a dock floating above the page. Other tabs show only their icon (their
 * name stays readable to screen readers); the open tab grows into a green pill with its name.
 */
export function BottomNav() {
  const { t } = useTranslation();
  const navRef = useHeightVariable<HTMLElement>('--bottom-nav-height');
  return (
    <nav ref={navRef} className={styles.nav} aria-label={t('a11y.mainNav')}>
      <ul className={styles.dock}>
        {APP_TABS.map((tab) => (
          <li key={tab.path} className={styles.cell}>
            <NavLink
              to={tab.path}
              className={({ isActive }) => cn(styles.item, isActive && styles.active)}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    name={isActive ? tab.activeIcon : tab.icon}
                    size={24}
                    className={styles.icon}
                  />
                  <span className={isActive ? styles.label : 'visually-hidden'}>
                    {t(tab.labelKey)}
                  </span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
