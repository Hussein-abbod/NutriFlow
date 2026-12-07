import { useMemo, useState, type ReactNode } from 'react';
import { EmptyState, Icon } from '@/components';
import { useCustomFoods } from '../../api/useCustomFoods';
import type { FoodPicks } from '../../hooks/useFoodPicks';
import { fromCustomFood } from '../../model/customFood';
import type { FoodItem } from '../../model/foodItem';
import { CustomFoodSheet, type CustomFoodEditing } from './CustomFoodSheet';
import { FoodSourceStatus } from './FoodSourceStatus';
import { SearchResultsList } from './SearchResultsList';
import styles from './MyFoodsTab.module.css';

export interface MyFoodsTabProps {
  picks: FoodPicks;
}

/** The user's own foods and meals: create one with its own calories, then pick it to log. */
export function MyFoodsTab({ picks }: MyFoodsTabProps) {
  const foods = useCustomFoods();
  const [editing, setEditing] = useState<CustomFoodEditing>(null);
  const entries = useMemo(
    () => (foods.data ?? []).map((food) => ({ food, item: fromCustomFood(food) })),
    [foods.data],
  );

  const edit = (item: FoodItem) => {
    const entry = entries.find((candidate) => candidate.item === item);
    if (entry) setEditing({ food: entry.food });
  };

  const createButton = (
    <button type="button" className={styles.create} onClick={() => setEditing({ food: null })}>
      <span className={styles.createIcon} aria-hidden="true">
        <Icon name="add" size={20} />
      </span>
      Create a food or meal
    </button>
  );

  let content: ReactNode;
  if (foods.isPending || foods.isError) {
    content = <FoodSourceStatus query={foods} loadingLabel="Loading your foods" />;
  } else if (entries.length === 0) {
    content = (
      <EmptyState
        icon="bookmarkBorder"
        title="No foods of your own yet"
        message="Save a home-made dish or a meal you eat often with its calories, then log it in one tap."
        action={createButton}
      />
    );
  } else {
    content = (
      <>
        <div className={styles.toolbar}>{createButton}</div>
        <SearchResultsList
          label="My foods"
          results={entries.map((entry) => entry.item)}
          isSelected={picks.isSelected}
          onToggle={picks.toggle}
          onEdit={edit}
        />
      </>
    );
  }

  return (
    <>
      {content}
      <CustomFoodSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onCreated={(food) => picks.pick(fromCustomFood(food))}
      />
    </>
  );
}
