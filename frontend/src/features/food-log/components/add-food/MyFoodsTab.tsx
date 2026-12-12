import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components';
import type { MealType } from '@/types/api';
import { useCustomFoods } from '../../api/useCustomFoods';
import type { FoodPicks } from '../../hooks/useFoodPicks';
import { fromCustomFood } from '../../model/customFood';
import type { FoodItem } from '../../model/foodItem';
import { AddTileButton } from './AddTileButton';
import { CustomFoodSheet, type CustomFoodEditing } from './CustomFoodSheet';
import { FoodSourceStatus } from './FoodSourceStatus';
import { SearchResultsList } from './SearchResultsList';
import styles from './MyFoodsTab.module.css';

export interface MyFoodsTabProps {
  /** Meal of the Add Food screen (the recipe ingredient search asks for it). */
  meal: MealType;
  picks: FoodPicks;
}

/**
 * The user's own foods and meals: create one with its own calories or from ingredients in the
 * food database, then pick it to log.
 */
export function MyFoodsTab({ meal, picks }: MyFoodsTabProps) {
  const { t } = useTranslation('addFood');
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
    <AddTileButton onClick={() => setEditing({ food: null })}>{t('mine.create')}</AddTileButton>
  );

  let content: ReactNode;
  if (foods.isPending || foods.isError) {
    content = <FoodSourceStatus query={foods} loadingLabel={t('mine.loading')} />;
  } else if (entries.length === 0) {
    content = (
      <EmptyState
        icon="bookmarkBorder"
        title={t('mine.emptyTitle')}
        message={t('mine.emptyMessage')}
        action={createButton}
      />
    );
  } else {
    content = (
      <>
        <div className={styles.toolbar}>{createButton}</div>
        <SearchResultsList
          label={t('mine.label')}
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
        meal={meal}
        onClose={() => setEditing(null)}
        onCreated={(food) => picks.pick(fromCustomFood(food))}
      />
    </>
  );
}
