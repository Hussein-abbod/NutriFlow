import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '@/features/dashboard';
import { useLanguageStore } from '@/lib/i18n';
import type { FoodItemUpdateDto, FoodSubmitRequestDto, MealType } from '@/types/api';
import { fromFoodResult, type FoodItem } from '../model/foodItem';
import { fromLoggedItem } from '../model/loggedItem';
import { FOOD_LIMITS } from '../schemas/limits';
import { foodLogApi } from './foodLogApi';
import { foodLogKeys, foodSearchKeys } from './queryKeys';

/** One day's logs grouped by meal (FoodLogProvider.loadDate). */
export function useDayLogs(isoDay: string) {
  const language = useLanguageStore((state) => state.language);
  return useQuery({
    queryKey: foodLogKeys.day(isoDay, language),
    queryFn: ({ signal }) => foodLogApi.day(isoDay, signal),
  });
}

/** GET /food-log/recent: the user's recent foods, ready to pick again. */
export function useRecentFoods() {
  const language = useLanguageStore((state) => state.language);
  return useQuery({
    queryKey: foodLogKeys.recent(language),
    queryFn: ({ signal }) => foodLogApi.recent(FOOD_LIMITS.recentFoods, signal),
    select: (items) => items.map(fromLoggedItem),
  });
}

/**
 * After a meal changes, the food log (also the unmounted tab, so it is fresh when the user
 * goes back to it) and the dashboard are reloaded.
 */
function useRefreshAfterLogChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: foodLogKeys.all, refetchType: 'all' }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
}

/** POST /food-log/submit: the saved meal comes back with the AI advice. */
export function useSubmitFoodLog() {
  const refresh = useRefreshAfterLogChange();
  return useMutation({
    mutationFn: (body: FoodSubmitRequestDto) => foodLogApi.submit(body),
    onSuccess: refresh,
  });
}

/** PUT /food-log/item/{id}: a new amount for a logged food; the day and dashboard refresh. */
export function useUpdateFoodItem() {
  const refresh = useRefreshAfterLogChange();
  return useMutation({
    mutationFn: ({ itemId, amount }: { itemId: number; amount: FoodItemUpdateDto }) =>
      foodLogApi.updateItem(itemId, amount),
    onSuccess: refresh,
  });
}

/** DELETE /food-log/item/{id} */
export function useDeleteFoodItem() {
  const refresh = useRefreshAfterLogChange();
  return useMutation({
    mutationFn: (itemId: number) => foodLogApi.deleteItem(itemId),
    onSuccess: refresh,
  });
}

export interface FoodSearchInput {
  query: string;
  meal: MealType;
  useAiParse: boolean;
}

const SEARCH_CACHE_MS = 10 * 60_000;

/** Offset of the page after `lastPage`, or `undefined` when there is none. */
function nextSearchOffset(
  input: FoodSearchInput | null,
  lastPage: readonly FoodItem[],
  lastOffset: number,
): number | undefined {
  if (!input || input.useAiParse || lastPage.length < FOOD_LIMITS.searchPageSize) return undefined;
  const next = lastOffset + lastPage.length;
  return next > FOOD_LIMITS.searchOffsetMax ? undefined : next;
}

/**
 * POST /food-log/text: catalog search, or AI parsing of a meal description. Catalog results
 * come in pages of 10 (`fetchNextPage` loads the next one); an AI parse is a single page.
 * `data` is every loaded result in order. Cached per search, so going back from Review &
 * Confirm shows the same results without a new request. `null` searches nothing.
 * No automatic retry: the screen has a Retry button.
 */
export function useFoodSearch(input: FoodSearchInput | null) {
  return useInfiniteQuery({
    queryKey: input
      ? foodSearchKeys.search(input.meal, input.query, input.useAiParse)
      : foodSearchKeys.all,
    queryFn: async ({ signal, pageParam }) => {
      if (!input) return [];
      const results = await foodLogApi.searchText(
        {
          query: input.query,
          meal_type: input.meal,
          use_ai_parse: input.useAiParse,
          ...(pageParam > 0 && { offset: pageParam }),
        },
        signal,
      );
      return results.map(fromFoodResult);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastOffset) =>
      nextSearchOffset(input, lastPage, lastOffset),
    select: (data) => data.pages.flat(),
    enabled: input !== null,
    staleTime: SEARCH_CACHE_MS,
    gcTime: SEARCH_CACHE_MS,
    retry: false,
  });
}

/** POST /food-log/barcode */
export function useLookupBarcode() {
  return useMutation({
    mutationFn: async (barcode: string) =>
      fromFoodResult(await foodLogApi.lookupBarcode({ barcode })),
  });
}

/** POST /food-log/image */
export function useIdentifyImage() {
  return useMutation({
    mutationFn: async (input: { imageBase64: string; meal: MealType }) => {
      const results = await foodLogApi.identifyImage({
        image_base64: input.imageBase64,
        meal_type: input.meal,
      });
      return results.map(fromFoodResult);
    },
  });
}
