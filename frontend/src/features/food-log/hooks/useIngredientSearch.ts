import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { MealType } from '@/types/api';
import { useFoodSearch, type FoodSearchInput } from '../api/useFoodLogQueries';
import { textSearchSchema, type TextSearchForm } from '../schemas/foodLogSchemas';

/** Search the food catalog for a recipe's ingredients (plain search, no AI). */
export function useIngredientSearch(meal: MealType) {
  const [input, setInput] = useState<FoodSearchInput | null>(null);
  const search = useFoodSearch(input);
  /** A new search is loading (not just the next page of results). */
  const searching = search.isFetching && !search.isFetchingNextPage;
  const form = useForm<TextSearchForm>({
    resolver: zodResolver(textSearchSchema),
    defaultValues: { query: '' },
  });

  const submit = form.handleSubmit(({ query }) => {
    if (searching) return;
    setInput({ query: query.trim(), meal, useAiParse: false });
  });

  const clear = () => {
    form.reset({ query: '' });
    setInput(null);
  };

  return {
    form,
    search,
    searching,
    hasSearched: input !== null,
    lastQuery: input?.query ?? '',
    submit,
    retry: () => void search.refetch(),
    clear,
  };
}
