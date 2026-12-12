import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import type { IconName } from '@/components/Icon/icons';
import { directionOf, useLanguageStore } from '@/lib/i18n';
import type { FoodSource } from '../../store/textSearchSession';
import { foodSourcePanelId, foodSourceTabId } from './foodSourceIds';
import styles from './FoodSourceTabs.module.css';

const SOURCES: readonly { value: FoodSource; icon: IconName }[] = [
  { value: 'search', icon: 'search' },
  { value: 'recent', icon: 'history' },
  { value: 'mine', icon: 'bookmarkBorder' },
];

/**
 * The tab a key moves to (wrapping around), or null for any other key. The arrows follow the
 * screen: in right-to-left layouts the next tab is on the left.
 */
function nextTabIndex(key: string, current: number, count: number, rtl: boolean): number | null {
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
  const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
  switch (key) {
    case forward:
      return (current + 1) % count;
    case backward:
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

export interface FoodSourceTabsProps {
  value: FoodSource;
  onChange: (source: FoodSource) => void;
  /** Links each tab to its panel (`foodSourcePanelId`). */
  idPrefix: string;
}

/** Search | Recent | My Foods: a segmented tab bar (arrow keys, Home and End move between tabs). */
export function FoodSourceTabs({ value, onChange, idPrefix }: FoodSourceTabsProps) {
  const { t } = useTranslation('addFood');
  const rtl = directionOf(useLanguageStore((state) => state.language)) === 'rtl';
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const current = SOURCES.findIndex((source) => source.value === value);
    const next = nextTabIndex(event.key, current, SOURCES.length, rtl);
    const target = next === null ? undefined : SOURCES[next];
    if (next === null || !target) return;
    event.preventDefault();
    onChange(target.value);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className={styles.tabs} role="tablist" aria-label={t('sources.label')}>
      {SOURCES.map((source, index) => {
        const selected = source.value === value;
        return (
          <button
            key={source.value}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={foodSourceTabId(idPrefix, source.value)}
            aria-selected={selected}
            aria-controls={foodSourcePanelId(idPrefix, source.value)}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(source.value)}
            onKeyDown={onKeyDown}
          >
            <Icon name={source.icon} size={18} />
            {t(`sources.${source.value}`)}
          </button>
        );
      })}
    </div>
  );
}
