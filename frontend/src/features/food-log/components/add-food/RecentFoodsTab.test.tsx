import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { FoodLogItemDto } from '@/types/api';
import { buildFoodResult, buildLogItem, TEST_API } from '@/test/fixtures';
import { createTestQueryClient, renderWithQuery } from '@/test/renderWithProviders';
import { server } from '@/test/server';
import { TextSearchPanel } from './TextSearchPanel';

const rice = buildLogItem();
const eggs = buildLogItem({
  id: 12,
  food_name: 'Egg, boiled',
  quantity: 2,
  unit: 'large egg',
  grams: 100,
  portions: [{ unit: 'large egg', gram_weight: 50 }],
  calories: 155,
});

function recentReturns(items: FoodLogItemDto[] = [eggs, rice], limits: string[] = []) {
  server.use(
    http.get(`${TEST_API}/food-log/recent`, ({ request }) => {
      limits.push(new URL(request.url).searchParams.get('limit') ?? '');
      return HttpResponse.json(items);
    }),
  );
  return limits;
}

function renderPanel(sessionKey = 'visit-1', queryClient = createTestQueryClient()) {
  const onReview = vi.fn();
  const view = renderWithQuery(
    <TextSearchPanel meal="dinner" sessionKey={sessionKey} onReview={onReview} />,
    queryClient,
  );
  return { onReview, user: userEvent.setup(), view };
}

const openRecent = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('tab', { name: 'Recent' }));

describe('Recent tab', () => {
  it('is not loaded until it is opened', async () => {
    const limits = recentReturns();
    const { user } = renderPanel();
    expect(limits).toEqual([]);

    await openRecent(user);
    await screen.findByRole('list', { name: 'Recent foods' });
    expect(limits).toEqual(['30']);
    expect(screen.queryByRole('textbox', { name: 'Search food' })).not.toBeInTheDocument();
  });

  it('lists the foods with the amount they were last logged in', async () => {
    recentReturns();
    const { user } = renderPanel();
    await openRecent(user);

    const list = await screen.findByRole('list', { name: 'Recent foods' });
    const cards = within(list).getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(within(cards[0] as HTMLElement).getByText('Egg, boiled')).toBeInTheDocument();
    expect(within(list).getByText('155 kcal / 2 large egg')).toBeInTheDocument();
    expect(within(list).getByText('260 kcal / 200 g')).toBeInTheDocument();
  });

  it('sends foods picked here and in the search to review together', async () => {
    recentReturns();
    server.use(
      http.post(`${TEST_API}/food-log/text`, () =>
        HttpResponse.json([buildFoodResult({ fdc_id: 9, food_name: 'Banana, raw' })]),
      ),
    );
    const { user, onReview } = renderPanel();

    await openRecent(user);
    await user.click(await screen.findByRole('button', { name: 'Add Egg, boiled' }));
    expect(screen.getByText('1 item(s) selected')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Search' }));
    await user.type(screen.getByRole('textbox', { name: 'Search food' }), 'banana{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Add Banana, raw' }));
    expect(screen.getByText('2 item(s) selected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Review & Confirm' }));
    const [items] = onReview.mock.calls[0] as [{ foodName: string; quantity: number }[]];
    expect(items.map((item) => [item.foodName, item.quantity])).toEqual([
      ['Egg, boiled', 2],
      ['Banana, raw', 100],
    ]);
  });

  it('says how the tab fills up when nothing was logged yet', async () => {
    recentReturns([]);
    const { user } = renderPanel();
    await openRecent(user);
    expect(await screen.findByRole('heading', { name: 'Nothing logged yet' })).toBeInTheDocument();
  });

  it('shows the error and retries', async () => {
    let calls = 0;
    server.use(
      http.get(`${TEST_API}/food-log/recent`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ detail: 'Server error.' }, { status: 500 })
          : HttpResponse.json([rice]);
      }),
    );
    const { user } = renderPanel();
    await openRecent(user);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('list', { name: 'Recent foods' })).toBeInTheDocument();
  });

  it('reopens on the same tab when the visit comes back from review', async () => {
    recentReturns();
    const queryClient = createTestQueryClient();
    const first = renderPanel('visit-1', queryClient);
    await openRecent(first.user);
    await screen.findByRole('list', { name: 'Recent foods' });
    first.view.unmount();

    renderPanel('visit-1', queryClient);
    expect(screen.getByRole('tab', { name: 'Recent' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('list', { name: 'Recent foods' })).toBeInTheDocument();
  });
});
