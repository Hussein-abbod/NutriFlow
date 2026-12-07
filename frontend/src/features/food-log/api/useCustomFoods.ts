import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CustomFoodRequestDto } from '@/types/api';
import { customFoodsApi } from './customFoodsApi';
import { customFoodKeys } from './queryKeys';

/** GET /custom-foods: the user's own foods, A to Z. */
export function useCustomFoods() {
  return useQuery({
    queryKey: customFoodKeys.all,
    queryFn: ({ signal }) => customFoodsApi.list(signal),
  });
}

function useRefreshCustomFoods() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: customFoodKeys.all });
}

/** POST /custom-foods, or PUT /custom-foods/{id} when `foodId` is given. */
export function useSaveCustomFood() {
  const refresh = useRefreshCustomFoods();
  return useMutation({
    mutationFn: ({ foodId, body }: { foodId: number | null; body: CustomFoodRequestDto }) =>
      foodId === null ? customFoodsApi.create(body) : customFoodsApi.update(foodId, body),
    onSuccess: refresh,
  });
}

/** DELETE /custom-foods/{id} */
export function useDeleteCustomFood() {
  const refresh = useRefreshCustomFoods();
  return useMutation({
    mutationFn: (foodId: number) => customFoodsApi.remove(foodId),
    onSuccess: refresh,
  });
}
