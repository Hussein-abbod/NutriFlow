import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { SnackbarHost } from '@/components';
import { buildCustomFood, buildFoodResult, TEST_API } from '@/test/fixtures';
import { renderWithQuery } from '@/test/renderWithProviders';
import { server } from '@/test/server';
import type { CustomFoodDto, CustomFoodRecipeRequestDto, TextSearchRequestDto } from '@/types/api';
import { useTextSearchSession } from '../../../store/textSearchSession';
import { TextSearchPanel } from '../TextSearchPanel';

const tomato = buildFoodResult({
  fdc_id: 170457,
  food_name: 'Tomato, raw',
  calories: 18,
  protein: 0.9,
  carbs: 4,
  fat: 0.2,
});
const chicken = buildFoodResult({
  fdc_id: 171477,
  food_name: 'Chicken breast, cooked',
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
});

/** /custom-foods and the catalog search; returns what was searched and saved. */
function backend(initial: CustomFoodDto[] = []) {
  let foods = [...initial];
  const searches: TextSearchRequestDto[] = [];
  const saved: { method: string; body: CustomFoodRecipeRequestDto }[] = [];
  const respond = (body: CustomFoodRecipeRequestDto, id: number) =>
    buildCustomFood({
      id,
      name: body.name,
      ingredients: body.ingredients,
    });
  server.use(
    http.get(`${TEST_API}/custom-foods`, () => HttpResponse.json(foods)),
    http.post(`${TEST_API}/food-log/text`, async ({ request }) => {
      const body = (await request.json()) as TextSearchRequestDto;
      searches.push(body);
      return HttpResponse.json(body.query.includes('tomato') ? [tomato] : [chicken]);
    }),
    http.post(`${TEST_API}/custom-foods`, async ({ request }) => {
      const body = (await request.json()) as CustomFoodRecipeRequestDto;
      saved.push({ method: 'POST', body });
      const created = respond(body, 42);
      foods = [...foods, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(`${TEST_API}/custom-foods/:id`, async ({ request, params }) => {
      const body = (await request.json()) as CustomFoodRecipeRequestDto;
      saved.push({ method: 'PUT', body });
      return HttpResponse.json(respond(body, Number(params.id)));
    }),
  );
  return { searches, saved };
}

async function renderMyFoods() {
  useTextSearchSession.getState().setSource('visit-1', 'mine');
  renderWithQuery(
    <>
      <TextSearchPanel meal="dinner" sessionKey="visit-1" onReview={vi.fn()} />
      <SnackbarHost />
    </>,
  );
  const user = userEvent.setup();
  await waitFor(() =>
    expect(screen.queryByRole('progressbar', { name: 'Loading your foods' })).toBeNull(),
  );
  return user;
}

const sheet = () => screen.getByRole('dialog');

async function addIngredient(
  user: ReturnType<typeof userEvent.setup>,
  query: string,
  name: string,
) {
  await user.click(within(sheet()).getByRole('button', { name: /^Add (more )?ingredients?$/ }));
  await user.type(within(sheet()).getByLabelText('Search ingredient'), `${query}{Enter}`);
  await user.click(await within(sheet()).findByRole('button', { name: `Add ${name}` }));
  await user.click(within(sheet()).getByRole('button', { name: /^Done · / }));
}

describe('Recipe from ingredients', () => {
  it('builds a food from database ingredients, adds up the nutrition and saves it', async () => {
    const { searches, saved } = backend();
    const user = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: 'Create a food or meal' }));
    await user.click(within(sheet()).getByLabelText('From ingredients'));

    await user.click(within(sheet()).getByRole('button', { name: 'Save recipe' }));
    expect(
      await within(sheet()).findByText('Add at least one ingredient from the food database.'),
    ).toBeInTheDocument();
    expect(saved).toEqual([]);

    await addIngredient(user, 'tomato', 'Tomato, raw');
    await addIngredient(user, 'chicken', 'Chicken breast, cooked');
    expect(searches.map((search) => [search.query, search.use_ai_parse])).toEqual([
      ['tomato', false],
      ['chicken', false],
    ]);

    const chickenAmount = within(sheet()).getByLabelText('Amount (g) of Chicken breast, cooked');
    await user.clear(chickenAmount);
    await user.type(chickenAmount, '200');
    await user.type(within(sheet()).getByLabelText('Recipe name'), 'Chicken pasta');

    const totals = within(sheet()).getByRole('region', { name: 'Total nutrition' });
    expect(within(totals).getByText('348')).toBeInTheDocument();
    expect(within(totals).getByText('62.9 g')).toBeInTheDocument();
    expect(within(totals).getByText('300 g')).toBeInTheDocument();

    await user.click(within(sheet()).getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findByText('Chicken pasta saved to My Foods')).toBeInTheDocument();
    expect(saved).toHaveLength(1);
    expect(saved[0]?.body).toMatchObject({
      name: 'Chicken pasta',
      ingredients: [
        { food_name: 'Tomato, raw', fdc_id: 170457, amount: 100, unit: 'g', grams: 100 },
        { food_name: 'Chicken breast, cooked', amount: 200, grams: 200, calories_per_100g: 165 },
      ],
    });
    expect(
      await screen.findByRole('button', { name: 'Add Chicken pasta', pressed: true }),
    ).toBeInTheDocument();
  });

  it('takes an ingredient out again and keeps the recipe when switching modes', async () => {
    backend();
    const user = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: 'Create a food or meal' }));
    await user.click(within(sheet()).getByLabelText('From ingredients'));
    await addIngredient(user, 'tomato', 'Tomato, raw');

    await user.click(within(sheet()).getByLabelText('Enter nutrition'));
    await user.click(within(sheet()).getByLabelText('From ingredients'));
    expect(within(sheet()).getByText('Tomato, raw')).toBeInTheDocument();

    await user.click(within(sheet()).getByRole('button', { name: 'Remove Tomato, raw' }));
    expect(within(sheet()).queryByText('Tomato, raw')).toBeNull();
  });

  it('opens a saved recipe with its ingredients and saves the changes', async () => {
    const pasta = buildCustomFood({
      id: 7,
      name: 'Chicken pasta',
      ingredients: [
        {
          food_name: 'Chicken breast, cooked',
          brand_name: null,
          fdc_id: 171477,
          amount: 200,
          unit: 'g',
          grams: 200,
          calories_per_100g: 165,
          protein_per_100g: 31,
          carbs_per_100g: 0,
          fat_per_100g: 3.6,
        },
      ],
    });
    const { saved } = backend([pasta]);
    const user = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: 'Edit Chicken pasta' }));

    expect(within(sheet()).getByRole('heading', { name: 'Edit recipe' })).toBeInTheDocument();
    expect(within(sheet()).queryByLabelText('Enter nutrition')).toBeNull();
    const amount = within(sheet()).getByLabelText('Amount (g) of Chicken breast, cooked');
    expect(amount).toHaveValue('200');
    await user.clear(amount);
    await user.type(amount, '300');
    await user.click(within(sheet()).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Chicken pasta updated')).toBeInTheDocument();
    expect(saved[0]).toMatchObject({
      method: 'PUT',
      body: { ingredients: [{ amount: 300, grams: 300 }] },
    });
  });
});
