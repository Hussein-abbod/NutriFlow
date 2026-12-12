import { useTranslation } from 'react-i18next';
import { showSnackbar } from '@/components';
import { duplicateItem, foodIdentity, type FoodItem } from '../model/foodItem';
import { FOOD_LIMITS } from '../schemas/limits';
import { useTextSearchSession, useTextSearchSessionFor } from '../store/textSearchSession';

/**
 * The foods picked on the Add Food screen, shared by its Search, Recent and My Foods tabs and
 * kept per visit (`entryKey`), so coming back from Review & Confirm restores them.
 */
export function useFoodPicks(entryKey: string) {
  const { t } = useTranslation('foodLog');
  const selected = useTextSearchSessionFor(entryKey).selected;
  const setSelected = useTextSearchSession((state) => state.setSelected);
  const selectedIds = new Set(selected.map(foodIdentity));
  const isSelected = (item: FoodItem) => selectedIds.has(foodIdentity(item));

  /** Add a food that is not picked yet. */
  const pick = (item: FoodItem) => {
    if (isSelected(item)) return;
    if (selected.length >= FOOD_LIMITS.maxItemsPerLog) {
      showSnackbar(t('tooManyFoods', { max: FOOD_LIMITS.maxItemsPerLog }), 'error');
      return;
    }
    setSelected(entryKey, [...selected, duplicateItem(item)]);
  };

  /** Pick a food, or put it back when it is already picked. */
  const toggle = (item: FoodItem) => {
    if (!isSelected(item)) {
      pick(item);
      return;
    }
    const id = foodIdentity(item);
    setSelected(
      entryKey,
      selected.filter((picked) => foodIdentity(picked) !== id),
    );
  };

  return { selected, isSelected, pick, toggle };
}

export type FoodPicks = ReturnType<typeof useFoodPicks>;
