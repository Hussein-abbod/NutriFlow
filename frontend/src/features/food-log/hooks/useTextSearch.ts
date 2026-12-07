import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { MealType } from '@/types/api';
import { useFoodSearch } from '../api/useFoodLogQueries';
import { textSearchSchema, type TextSearchForm } from '../schemas/foodLogSchemas';
import { useTextSearchSession, useTextSearchSessionFor } from '../store/textSearchSession';

/**
 * The Search tab of the Add Food screen: the query form and the results. Kept in a session per
 * visit (`entryKey`), so coming back from Review & Confirm restores the last search.
 */
export function useTextSearch(meal: MealType, entryKey: string) {
  const session = useTextSearchSessionFor(entryKey);
  const setSearch = useTextSearchSession((state) => state.setSearch);
  const search = useFoodSearch(session.search);
  const form = useForm<TextSearchForm>({
    resolver: zodResolver(textSearchSchema),
    defaultValues: { query: session.search?.query ?? '' },
  });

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

  return {
    form,
    search,
    hasSearched: session.search !== null,
    lastQuery: session.search?.query ?? '',
    submitSearch,
    retry,
    clear,
  };
}
