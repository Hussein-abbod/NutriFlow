import { delay, http, HttpResponse } from 'msw';
import type {
  CoachFoodDraftDto,
  CoachMessageDto,
  CoachMessageRequestDto,
  CoachRole,
  FoodItemResultDto,
  FoodSubmitRequestDto,
  MealType,
} from '@/types/api';
import { TEST_API } from './fixtures';

export function buildCoachMessage(
  role: CoachRole,
  content: string,
  id = Math.floor(Math.random() * 1e6),
): CoachMessageDto {
  return { id, role, content, created_at: '2026-11-24T09:00:00Z' };
}

function draftFood(overrides: Partial<FoodItemResultDto>): FoodItemResultDto {
  return {
    fdc_id: null,
    food_id: 1,
    food_name: 'Food',
    brand_name: null,
    is_verified: true,
    is_liquid: false,
    serving_size: 1,
    serving_unit: 'g',
    portions: [],
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sodium: 0,
    ...overrides,
  };
}

/** 2 large eggs (100 g): 143 kcal, P 12.6 g, C 0.7 g, F 9.5 g (USDA, per 100 g). */
export const buildDraftEggs = () =>
  draftFood({
    fdc_id: 171287,
    food_name: 'Egg, whole, raw',
    serving_size: 2,
    serving_unit: 'large egg',
    portions: [{ unit: 'large egg', gram_weight: 50 }],
    calories: 143,
    protein: 12.6,
    carbs: 0.7,
    fat: 9.5,
  });

/** 1 cup of whole milk (244 g = 240 ml): 149 kcal, P 7.8 g, C 11.7 g, F 8.1 g. */
export const buildDraftMilk = () =>
  draftFood({
    fdc_id: 171265,
    food_name: 'Milk, whole, 3.25% milkfat',
    is_liquid: true,
    serving_size: 1,
    serving_unit: 'cup',
    portions: [
      { unit: 'ml', gram_weight: 1.0167 },
      { unit: 'cup', gram_weight: 244 },
    ],
    calories: 61,
    protein: 3.2,
    carbs: 4.8,
    fat: 3.3,
  });

export function buildFoodDraft(meal: MealType | null = 'breakfast'): CoachFoodDraftDto {
  return { meal_type: meal, items: [buildDraftEggs(), buildDraftMilk()] };
}

export interface CoachServerOptions {
  /** Answer with this reply (default: "Coach reply to: <message>"). */
  reply?: (message: string) => string;
  /** The advice stored on each food log id ("Discuss with Coach AI"). */
  adviceByLogId?: Record<number, string>;
  /** Delay before /coach/message answers, e.g. 'infinite' to keep the coach typing. */
  replyDelay?: number | 'infinite';
  /** The food draft the coach answers a message with ("I ate …"), or null for a text reply. */
  draftFor?: (message: string) => CoachFoodDraftDto | null;
  /** Status of POST /coach/messages/{id}/log (default 200). */
  logStatus?: number;
}

/**
 * A small in-memory coach server: GET /coach/history, POST /coach/message (question or
 * meal), POST /coach/messages/{id}/log, DELETE /coach/history. `requests` and `logRequests`
 * record the POST bodies.
 */
export function coachServer(initial: CoachMessageDto[] = [], options: CoachServerOptions = {}) {
  const messages = [...initial];
  const requests: CoachMessageRequestDto[] = [];
  const logRequests: FoodSubmitRequestDto[] = [];
  let nextId = 1000;
  const add = (role: CoachRole, content: string, foodDraft?: CoachFoodDraftDto) => {
    const message = {
      ...buildCoachMessage(role, content, nextId++),
      food_draft: foodDraft ?? null,
    };
    messages.push(message);
    return message;
  };

  const handlers = [
    http.get(`${TEST_API}/coach/history`, () => HttpResponse.json(messages)),
    http.post(`${TEST_API}/coach/message`, async ({ request }) => {
      const body = (await request.json()) as CoachMessageRequestDto;
      requests.push(body);
      if (options.replyDelay !== undefined) await delay(options.replyDelay);
      if ('food_log_id' in body) {
        add('assistant', options.adviceByLogId?.[body.food_log_id] ?? 'Unknown advice');
        return HttpResponse.json(add('assistant', 'Happy to talk about this meal.'));
      }
      add('user', body.message);
      const draft = options.draftFor?.(body.message);
      if (draft) return HttpResponse.json(add('assistant', 'Found your food.', draft));
      const reply = options.reply?.(body.message) ?? `Coach reply to: ${body.message}`;
      return HttpResponse.json(add('assistant', reply));
    }),
    http.post(`${TEST_API}/coach/messages/:id/log`, async ({ params, request }) => {
      const body = (await request.json()) as FoodSubmitRequestDto;
      logRequests.push(body);
      if (options.logStatus && options.logStatus !== 200) {
        return HttpResponse.json(
          { detail: 'This food is already logged.' },
          { status: options.logStatus },
        );
      }
      const index = messages.findIndex((message) => message.id === Number(params.id));
      const message = messages[index];
      if (!message) return HttpResponse.json({ detail: 'Food draft not found.' }, { status: 404 });
      const logged = {
        ...message,
        food_log: { id: 77, meal_type: body.meal_type, total_calories: 292 },
      };
      messages[index] = logged;
      return HttpResponse.json(logged);
    }),
    http.delete(`${TEST_API}/coach/history`, () => {
      messages.length = 0;
      return new HttpResponse(null, { status: 204 });
    }),
  ];
  return { handlers, messages, requests, logRequests };
}
