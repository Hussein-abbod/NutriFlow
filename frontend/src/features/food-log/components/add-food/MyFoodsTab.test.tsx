import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { SnackbarHost } from '@/components';
import type { CustomFoodDto, CustomFoodValuesRequestDto } from '@/types/api';
import { buildCustomFood, TEST_API } from '@/test/fixtures';
import { renderWithQuery } from '@/test/renderWithProviders';
import { server } from '@/test/server';
import { useTextSearchSession } from '../../store/textSearchSession';
import { TextSearchPanel } from './TextSearchPanel';

const lasagna = buildCustomFood();

/** An in-memory /custom-foods backend; returns the request bodies it received. */
function customFoodsBackend(initial: CustomFoodDto[] = [lasagna]) {
  let foods = [...initial];
  const received: { method: string; body?: CustomFoodValuesRequestDto }[] = [];
  server.use(
    http.get(`${TEST_API}/custom-foods`, () => HttpResponse.json(foods)),
    http.post(`${TEST_API}/custom-foods`, async ({ request }) => {
      const body = (await request.json()) as CustomFoodValuesRequestDto;
      received.push({ method: 'POST', body });
      if (foods.some((food) => food.name === body.name)) {
        return HttpResponse.json(
          { detail: `You already have a food called "${body.name}".` },
          { status: 409 },
        );
      }
      const created = {
        ...body,
        servings: 1,
        ingredients: [],
        id: 99,
        updated_at: '2026-12-07T12:00:00Z',
      };
      foods = [...foods, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(`${TEST_API}/custom-foods/:id`, async ({ request, params }) => {
      const body = (await request.json()) as CustomFoodValuesRequestDto;
      received.push({ method: 'PUT', body });
      const updated = {
        ...body,
        servings: 1,
        ingredients: [],
        id: Number(params.id),
        updated_at: '2026-12-07T13:00:00Z',
      };
      foods = foods.map((food) => (food.id === updated.id ? updated : food));
      return HttpResponse.json(updated);
    }),
    http.delete(`${TEST_API}/custom-foods/:id`, ({ params }) => {
      received.push({ method: 'DELETE' });
      foods = foods.filter((food) => food.id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return received;
}

async function renderMyFoods() {
  useTextSearchSession.getState().setSource('visit-1', 'mine');
  const onReview = vi.fn();
  renderWithQuery(
    <>
      <TextSearchPanel meal="lunch" sessionKey="visit-1" onReview={onReview} />
      <SnackbarHost />
    </>,
  );
  const user = userEvent.setup();
  await waitFor(() =>
    expect(screen.queryByRole('progressbar', { name: 'Loading your foods' })).toBeNull(),
  );
  return { user, onReview };
}

const sheet = () => screen.getByRole('dialog');

describe('My Foods tab', () => {
  it('lists the foods with kcal per serving and picks one to log', async () => {
    customFoodsBackend();
    const { user, onReview } = await renderMyFoods();

    const list = screen.getByRole('list', { name: 'My foods' });
    expect(within(list).getByText('520 kcal / 1 serving')).toBeInTheDocument();
    await user.click(within(list).getByRole('button', { name: "Add Mum's lasagna" }));
    await user.click(screen.getByRole('button', { name: 'Review & Confirm' }));

    const [items] = onReview.mock.calls[0] as [{ foodName: string; unit: string }[]];
    expect(items.map((item) => [item.foodName, item.unit])).toEqual([["Mum's lasagna", 'serving']]);
  });

  it('invites the user to create the first food', async () => {
    customFoodsBackend([]);
    await renderMyFoods();
    expect(screen.getByRole('heading', { name: 'No foods of your own yet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a food or meal' })).toBeInTheDocument();
  });

  it('validates the new food, saves it and picks it', async () => {
    const received = customFoodsBackend([]);
    const { user } = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: 'Create a food or meal' }));

    await user.click(within(sheet()).getByRole('button', { name: 'Save food' }));
    expect(await within(sheet()).findByText('Give your food a name.')).toBeInTheDocument();
    expect(within(sheet()).getByText('Enter calories from 0 to 10,000.')).toBeInTheDocument();
    expect(received).toEqual([]);

    await user.type(within(sheet()).getByLabelText('Food or meal name'), 'Green smoothie');
    await user.clear(within(sheet()).getByLabelText('Serving size'));
    await user.type(within(sheet()).getByLabelText('Serving size'), '300');
    await user.click(within(sheet()).getByLabelText('ml'));
    await user.type(within(sheet()).getByLabelText('Calories (kcal)'), '210');
    await user.type(within(sheet()).getByLabelText('Protein (g)'), '6.5');
    await user.click(within(sheet()).getByRole('button', { name: 'Save food' }));

    expect(await screen.findByText('Green smoothie saved to My Foods')).toBeInTheDocument();
    expect(received).toEqual([
      {
        method: 'POST',
        body: {
          name: 'Green smoothie',
          serving_grams: 300,
          is_liquid: true,
          calories: 210,
          protein: 6.5,
          carbs: 0,
          fat: 0,
        },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      await screen.findByRole('button', { name: 'Add Green smoothie', pressed: true }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 item(s) selected')).toBeInTheDocument();
  });

  it('keeps the sheet open with the reason when the name is taken', async () => {
    customFoodsBackend();
    const { user } = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: 'Create a food or meal' }));
    await user.type(within(sheet()).getByLabelText('Food or meal name'), "Mum's lasagna");
    await user.type(within(sheet()).getByLabelText('Calories (kcal)'), '500');
    await user.click(within(sheet()).getByRole('button', { name: 'Save food' }));

    expect(await within(sheet()).findByRole('alert')).toHaveTextContent(
      'You already have a food called "Mum\'s lasagna".',
    );
  });

  it('changes a food', async () => {
    const received = customFoodsBackend();
    const { user } = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: "Edit Mum's lasagna" }));

    const calories = within(sheet()).getByLabelText('Calories (kcal)');
    expect(calories).toHaveValue('520');
    await user.clear(calories);
    await user.type(calories, '480');
    await user.click(within(sheet()).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('480 kcal / 1 serving')).toBeInTheDocument();
    expect(received[0]).toMatchObject({ method: 'PUT', body: { calories: 480 } });
  });

  it('deletes a food after confirming', async () => {
    const received = customFoodsBackend();
    const { user } = await renderMyFoods();
    await user.click(screen.getByRole('button', { name: "Edit Mum's lasagna" }));
    await user.click(within(sheet()).getByRole('button', { name: 'Delete food' }));

    const confirm = screen.getByRole('alertdialog', { name: 'Delete food?' });
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText("Mum's lasagna deleted")).toBeInTheDocument();
    expect(received).toEqual([{ method: 'DELETE' }]);
    expect(
      await screen.findByRole('heading', { name: 'No foods of your own yet' }),
    ).toBeInTheDocument();
  });
});
