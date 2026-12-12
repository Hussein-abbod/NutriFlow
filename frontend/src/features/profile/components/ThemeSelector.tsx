import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import type { IconName } from '@/components/Icon/icons';
import { useThemeStore, type ThemePreference } from '@/lib/theme';
import styles from './SegmentedSetting.module.css';

const OPTIONS: readonly { value: ThemePreference; icon: IconName }[] = [
  { value: 'system', icon: 'smartphone' },
  { value: 'light', icon: 'lightModeOutlined' },
  { value: 'dark', icon: 'darkModeOutlined' },
];

/** Theme toggle (new): follow the system like Flutter, or force light / dark. */
export function ThemeSelector() {
  const { t } = useTranslation('profile');
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{t('settings.theme')}</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name="theme"
              className="visually-hidden"
              value={option.value}
              checked={preference === option.value}
              onChange={() => setPreference(option.value)}
            />
            <Icon name={option.icon} size={18} />
            {t(`settings.themes.${option.value}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
