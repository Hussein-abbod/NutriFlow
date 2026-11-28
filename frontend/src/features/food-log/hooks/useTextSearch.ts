import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { showSnackbar } from '@/components';
import type { MealType } from '@/types/api';
import { useFoodSearch } from '../api/useFoodLogQueries';
import { duplicateItem, foodIdentity, type FoodItem } from '../model/foodItem';
import { textSearchSchema, type TextSearchForm } from '../schemas/foodLogSchemas';
import { FOOD_LIMITS } from '../schemas/limits';
import { useTextSearchSession, useTextSearchSessionFor } from '../store/textSearchSession';

/**
 * TextFoodScreen state: the query form, the results and the foods picked so far. Kept in a
 * session per visit (`entryKey`), so coming back from Review & Confirm restores all of it.
 */
export function useTextSearch(meal: MealType, entryKey: string) {
  const session = useTextSearchSessionFor(entryKey);
  const setSearch = useTextSearchSession((state) => state.setSearch);
  const setSelected = useTextSearchSession((state) => state.setSelected);
  const search = useFoodSearch(session.search);
  const form = useForm<TextSearchForm>({
    resolver: zodResolver(textSearchSchema),
    defaultValues: { query: session.search?.query ?? '' },
  });
  const selected = session.selected;
  const selectedIds = new Set(selected.map(foodIdentity));

  /** Submit handler for the plain search (`useAiParse: false`) or the AI parse button. */
  const submitSearch = (useAiParse: boolean) =>
    form.handleSubmit(({ query }) => {
      if (search.isFetching) return;
      setSearch(entryKey, { query: query.trim(), meal, useAiParse });
    });

  const retry = () => void search.refetch();

  const clear = () => {
    form.reset({ query: '' });
    setSearch(entryKey, null);
  };

  /** Pick a food, or put it back when it is already picked. */
  const toggle = (item: FoodItem) => {
    const id = foodIdentity(item);
    if (selectedIds.has(id)) {
      setSelected(
        entryKey,
        selected.filter((picked) => foodIdentity(picked) !== id),
      );
      return;
    }
    if (selected.length >= FOOD_LIMITS.maxItemsPerLog) {
      showSnackbar(`You can log up to ${FOOD_LIMITS.maxItemsPerLog} foods at once.`, 'error');
      return;
    }
    setSelected(entryKey, [...selected, duplicateItem(item)]);
  };

  return {
    form,
    search,
    hasSearched: session.search !== null,
    lastQuery: session.search?.query ?? '',
    submitSearch,
    retry,
    clear,
    selected,
    isSelected: (item: FoodItem) => selectedIds.has(foodIdentity(item)),
    toggle,
  };
}
