import { AI_REQUEST_TIMEOUT_MS, apiClient } from '@/lib/api';
import type {
  BarcodeRequestDto,
  DayLogsDto,
  FoodItemResultDto,
  FoodItemUpdateDto,
  FoodLogDto,
  FoodLogItemDto,
  FoodSubmitRequestDto,
  ImageRequestDto,
  TextSearchRequestDto,
} from '@/types/api';

/**
 * services/food_log_service.dart. Day logs always use `/history?log_date=` with the
 * client's own calendar day (like Flutter): `/today` uses the server's date, which can be
 * a different day than the user's.
 */
export const foodLogApi = {
  day: (isoDay: string, signal?: AbortSignal) =>
    apiClient.get<DayLogsDto>(`/food-log/history?log_date=${encodeURIComponent(isoDay)}`, {
      signal,
    }),

  /** Distinct foods the user logged, newest first, each with the amount last logged. */
  recent: (limit: number, signal?: AbortSignal) =>
    apiClient.get<FoodLogItemDto[]>(`/food-log/recent?limit=${limit}`, { signal }),

  searchText: (body: TextSearchRequestDto, signal?: AbortSignal) =>
    apiClient.post<FoodItemResultDto[]>('/food-log/text', body, {
      timeoutMs: body.use_ai_parse ? AI_REQUEST_TIMEOUT_MS : undefined,
      signal,
    }),

  lookupBarcode: (body: BarcodeRequestDto) =>
    apiClient.post<FoodItemResultDto>('/food-log/barcode', body),

  identifyImage: (body: ImageRequestDto) =>
    apiClient.post<FoodItemResultDto[]>('/food-log/image', body, {
      timeoutMs: AI_REQUEST_TIMEOUT_MS,
    }),

  submit: (body: FoodSubmitRequestDto) =>
    apiClient.post<FoodLogDto>('/food-log/submit', body, { timeoutMs: AI_REQUEST_TIMEOUT_MS }),

  updateItem: (itemId: number, body: FoodItemUpdateDto) =>
    apiClient.put<FoodLogItemDto>(`/food-log/item/${itemId}`, body),

  deleteItem: (itemId: number) => apiClient.delete<undefined>(`/food-log/item/${itemId}`),
};
