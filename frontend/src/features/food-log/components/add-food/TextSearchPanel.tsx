import { useId, useState, type ReactNode } from 'react';
import type { MealType } from '@/types/api';
import { useFoodPicks } from '../../hooks/useFoodPicks';
import type { FoodItem } from '../../model/foodItem';
import {
  useTextSearchSession,
  useTextSearchSessionFor,
  type FoodSource,
} from '../../store/textSearchSession';
import { foodSourcePanelId, foodSourceTabId } from './foodSourceIds';
import { FoodSourceTabs } from './FoodSourceTabs';
import { MyFoodsTab } from './MyFoodsTab';
import { RecentFoodsTab } from './RecentFoodsTab';
import { SearchTab } from './SearchTab';
import { SelectionBar } from './SelectionBar';
import styles from './TextSearchPanel.module.css';

export interface TextSearchPanelProps {
  meal: MealType;
  /** This visit of the screen: Back from Review & Confirm returns to the same session. */
  sessionKey: string;
  onReview: (items: FoodItem[]) => void;
}

const SOURCES: readonly FoodSource[] = ['search', 'recent', 'mine'];

/**
 * The Add Food screen: find foods by Search, in the Recent log or in My Foods. Foods picked on
 * any tab go to Review & Confirm together. A tab is mounted on its first visit and then kept,
 * so switching back keeps what was typed and loaded.
 */
export function TextSearchPanel({ meal, sessionKey, onReview }: TextSearchPanelProps) {
  const idPrefix = useId();
  const picks = useFoodPicks(sessionKey);
  const source = useTextSearchSessionFor(sessionKey).source;
  const setSource = useTextSearchSession((state) => state.setSource);
  const [visited, setVisited] = useState<ReadonlySet<FoodSource>>(() => new Set([source]));
  if (!visited.has(source)) setVisited(new Set([...visited, source]));

  const panels: Record<FoodSource, () => ReactNode> = {
    search: () => <SearchTab meal={meal} sessionKey={sessionKey} picks={picks} />,
    recent: () => <RecentFoodsTab picks={picks} />,
    mine: () => <MyFoodsTab meal={meal} picks={picks} />,
  };

  return (
    <div className={styles.panel}>
      <FoodSourceTabs
        value={source}
        onChange={(next) => setSource(sessionKey, next)}
        idPrefix={idPrefix}
      />
      {SOURCES.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={foodSourcePanelId(idPrefix, tab)}
          aria-labelledby={foodSourceTabId(idPrefix, tab)}
          hidden={tab !== source}
          className={styles.tabPanel}
        >
          {visited.has(tab) && panels[tab]()}
        </div>
      ))}

      {picks.selected.length > 0 && (
        <SelectionBar count={picks.selected.length} onReview={() => onReview(picks.selected)} />
      )}
    </div>
  );
}
