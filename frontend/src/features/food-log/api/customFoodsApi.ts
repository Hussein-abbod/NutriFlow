import { apiClient } from '@/lib/api';
import type { CustomFoodDto, CustomFoodRequestDto } from '@/types/api';

/** The user's own foods (`/custom-foods`). */
export const customFoodsApi = {
  list: (signal?: AbortSignal) => apiClient.get<CustomFoodDto[]>('/custom-foods', { signal }),

  create: (body: CustomFoodRequestDto) => apiClient.post<CustomFoodDto>('/custom-foods', body),

  update: (foodId: number, body: CustomFoodRequestDto) =>
    apiClient.put<CustomFoodDto>(`/custom-foods/${foodId}`, body),

  remove: (foodId: number) => apiClient.delete<undefined>(`/custom-foods/${foodId}`),
};
