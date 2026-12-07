export const foodLogKeys = {
  all: ['food-log'] as const,
  day: (isoDay: string) => [...foodLogKeys.all, 'day', isoDay] as const,
  /** Under `all`, so logging, editing or deleting a food refreshes the Recent tab too. */
  recent: () => [...foodLogKeys.all, 'recent'] as const,
};

export const customFoodKeys = {
  all: ['custom-foods'] as const,
};

/**
 * Text searches live under their own root: invalidating the food log after a submit must
 * not refetch them (an AI parse is slow and costs a model call).
 */
export const foodSearchKeys = {
  all: ['food-search'] as const,
  search: (meal: string, query: string, useAiParse: boolean) =>
    [...foodSearchKeys.all, meal, useAiParse ? 'ai' : 'plain', query] as const,
};
