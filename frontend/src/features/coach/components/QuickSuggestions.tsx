import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import type { IconName } from '@/components/Icon/icons';
import styles from './QuickSuggestions.module.css';

interface Suggestion {
  /** Key under `suggestions` in the coach namespace: its chip `label` and the `message` sent. */
  key: 'mealIdeas' | 'analyzeDiet' | 'lowCalorieSnacks';
  icon: IconName;
}

/** The `_QuickChip`s shown while the chat is empty. The question goes out in the app's language. */
const QUICK_SUGGESTIONS: readonly Suggestion[] = [
  { key: 'mealIdeas', icon: 'lightbulbOutline' },
  { key: 'analyzeDiet', icon: 'analyticsOutlined' },
  { key: 'lowCalorieSnacks', icon: 'eco' },
];

export function QuickSuggestions({ onPick }: { onPick: (message: string) => void }) {
  const { t } = useTranslation('coach');
  return (
    <ul className={styles.list} aria-label={t('suggestions.label')}>
      {QUICK_SUGGESTIONS.map(({ key, icon }) => (
        <li key={key}>
          <button
            type="button"
            className={styles.chip}
            onClick={() => onPick(t(`suggestions.${key}.message`))}
          >
            <Icon name={icon} size={16} className={styles.icon} />
            {t(`suggestions.${key}.label`)}
          </button>
        </li>
      ))}
    </ul>
  );
}
