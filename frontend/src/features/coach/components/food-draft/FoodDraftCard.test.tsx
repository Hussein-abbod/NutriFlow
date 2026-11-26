import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { sessionHandlers } from '@/test/authHandlers';
import {
  buildCoachMessage,
  buildFoodDraft,
  coachServer,
  type CoachServerOptions,
} from '@/test/coachHandlers';
import { buildUser } from '@/test/fixtures';
import { renderApp } from '@/test/renderApp';
import { server } from '@/test/server';
import type { CoachMessageDto, MealType } from '@/types/api';

const user = buildUser({ is_profile_complete: true });

function renderCoach(options: CoachServerOptions = {}, history: CoachMessageDto[] = []) {
  const coach = coachServer(history, options);
  server.use(...sessionHandlers(user), ...coach.handlers);
  return { ...renderApp('/coach'), coach, userEvents: userEvent.setup() };
}

/** Tells the coach what was eaten; the coach answers with a draft for `meal`. */
async function reportFood(meal: MealType | null = 'breakfast') {
  const view = renderCoach({ draftFor: () => buildFoodDraft(meal) });
  const input = await screen.findByRole('textbox', { name: 'Message Coach AI' });
  await view.userEvents.type(input, 'I ate 2 eggs and a cup of milk');
  await view.userEvents.click(screen.getByRole('button', { name: 'Send message' }));
  const card = await screen.findByRole('region', { name: 'Food to add' });
  return { ...view, card };
}

const items = (card: HTMLElement) =>
  within(within(card).getByRole('list', { name: 'Found food' })).getAllByRole('listitem');
function itemAt(card: HTMLElement, index: number): HTMLElement {
  const item = items(card)[index];
  if (!item) throw new Error(`No food at position ${index}`);
  return item;
}
const mealSelect = (card: HTMLElement) => within(card).getByRole('combobox', { name: 'Adding to' });
const addButton = (card: HTMLElement) => within(card).getByRole('button', { name: /^Add \d/ });

beforeAll(() => import('@/features/coach'));

describe('FoodDraftCard', () => {
  it('shows each food with its amount, weight and calories, and the meal for the time', async () => {
    const { card } = await reportFood('breakfast');

    expect(mealSelect(card)).toHaveValue('breakfast');
    const eggs = itemAt(card, 0);
    const milk = itemAt(card, 1);
    expect(eggs).toHaveTextContent('Egg, whole, raw143 kcal');
    expect(
      within(eggs).getByRole('group', { name: 'Amount of Egg, whole, raw' }),
    ).toHaveTextContent('2 large egg');
    expect(within(eggs).getByRole('combobox', { name: 'Unit for Egg, whole, raw' })).toHaveValue(
      'large egg',
    );
    expect(eggs).toHaveTextContent('= 100 g');
    expect(milk).toHaveTextContent('Milk, whole, 3.25% milkfat149 kcal');
    expect(milk).toHaveTextContent('= 240 ml');

    const macros = within(card).getByRole('list', { name: 'Macros' });
    expect(
      within(macros)
        .getAllByRole('listitem')
        .map((macro) => macro.textContent),
    ).toEqual(['PProtein 20.4 g', 'CCarbs 12.4 g', 'FFat 17.6 g']);
    expect(card).toHaveTextContent('292 kcal');
    expect(addButton(card)).toHaveAccessibleName('Add 2 items');
  });

  it('adds the food to the chosen meal and then shows where it went', async () => {
    const { card, coach, userEvents } = await reportFood('breakfast');

    await userEvents.selectOptions(mealSelect(card), 'Dinner');
    await userEvents.click(addButton(card));

    expect(await screen.findByText('Added to Dinner · 292 kcal')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Food to add' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View log' })).toHaveAttribute('href', '/food-log');
    expect(coach.logRequests).toHaveLength(1);
    const [request] = coach.logRequests;
    expect(request).toMatchObject({ meal_type: 'dinner', log_method: 'text' });
    expect(request?.log_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(request?.items).toEqual([
      expect.objectContaining({
        food_name: 'Egg, whole, raw',
        quantity: 2,
        unit: 'large egg',
        calories: 143,
        protein: 12.6,
        nutritionix_food_id: '171287',
      }),
      expect.objectContaining({
        food_name: 'Milk, whole, 3.25% milkfat',
        quantity: 1,
        unit: 'cup',
      }),
    ]);
  });

  it('asks for the meal when the time did not tell it', async () => {
    const { card, coach, userEvents } = await reportFood(null);

    expect(mealSelect(card)).toHaveValue('');
    expect(mealSelect(card)).toHaveAccessibleDescription('Pick the meal to add this food to.');
    expect(addButton(card)).toBeDisabled();

    await userEvents.selectOptions(mealSelect(card), 'Snack');
    expect(addButton(card)).toBeEnabled();
    expect(within(card).queryByText('Pick the meal to add this food to.')).not.toBeInTheDocument();
    await userEvents.click(addButton(card));
    await screen.findByText('Added to Snack · 292 kcal');
    expect(coach.logRequests[0]?.meal_type).toBe('snack');
  });

  it('updates calories and totals when amounts, units or items change', async () => {
    const { card, userEvents } = await reportFood();

    await userEvents.click(within(card).getByRole('button', { name: 'More Egg, whole, raw' }));
    const eggs = () => itemAt(card, 0);
    expect(eggs()).toHaveTextContent('215 kcal');
    expect(eggs()).toHaveTextContent('= 150 g');

    await userEvents.selectOptions(
      within(eggs()).getByRole('combobox', { name: 'Unit for Egg, whole, raw' }),
      'g',
    );
    expect(within(eggs()).getByRole('group')).toHaveTextContent('150 g');
    expect(eggs()).toHaveTextContent('215 kcal');
    expect(eggs()).not.toHaveTextContent('=');

    await userEvents.click(
      within(card).getByRole('button', { name: 'Remove Milk, whole, 3.25% milkfat' }),
    );
    expect(items(card)).toHaveLength(1);
    expect(card).toHaveTextContent('215 kcal');
    expect(addButton(card)).toHaveAccessibleName('Add 1 item');

    await userEvents.click(within(card).getByRole('button', { name: 'Remove Egg, whole, raw' }));
    expect(card).toHaveTextContent('No food left to add.');
    expect(within(card).getByRole('button', { name: 'Add 0 items' })).toBeDisabled();
  });

  it('keeps the card and shows the error when adding fails', async () => {
    const view = renderCoach({ logStatus: 409 }, [
      { ...buildCoachMessage('assistant', 'Found your food.', 5), food_draft: buildFoodDraft() },
    ]);
    const card = await screen.findByRole('region', { name: 'Food to add' });

    await view.userEvents.click(addButton(card));

    expect(await screen.findByText('This food is already logged.')).toBeVisible();
    await waitFor(() => expect(addButton(card)).toBeEnabled());
  });

  it('shows stored drafts that were already added as a note', async () => {
    renderCoach({}, [
      {
        ...buildCoachMessage('assistant', 'Found your food.', 5),
        food_draft: buildFoodDraft(),
        food_log: { id: 9, meal_type: 'lunch', total_calories: 1234.4 },
      },
    ]);
    expect(await screen.findByText('Added to Lunch · 1,234 kcal')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Food to add' })).not.toBeInTheDocument();
  });
});
