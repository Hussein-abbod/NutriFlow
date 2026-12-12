import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { SnackbarHost } from '@/components';
import { useLanguageStore } from '@/lib/i18n';
import type { TextSearchRequestDto } from '@/types/api';
import { buildFoodResult, TEST_API } from '@/test/fixtures';
import { createTestQueryClient, renderWithQuery } from '@/test/renderWithProviders';
import { server } from '@/test/server';
import { TextSearchPanel } from './TextSearchPanel';

const rice = buildFoodResult();
const chicken = buildFoodResult({
  fdc_id: 2,
  food_name: 'Chicken Strips',
  brand_name: 'E2E Foods',
  serving_size: 85,
  calories: 165,
});

function searchReturns(results = [rice, chicken], requests: TextSearchRequestDto[] = []) {
  server.use(
    http.post(`${TEST_API}/food-log/text`, async ({ request }) => {
      requests.push((await request.json()) as TextSearchRequestDto);
      await delay(20);
      return HttpResponse.json(results);
    }),
  );
  return requests;
}

function renderPanel(sessionKey = 'visit-1', queryClient = createTestQueryClient()) {
  const onReview = vi.fn();
  const view = renderWithQuery(
    <>
      <TextSearchPanel meal="lunch" sessionKey={sessionKey} onReview={onReview} />
      <SnackbarHost />
    </>,
    queryClient,
  );
  return { onReview, user: userEvent.setup(), view };
}

const searchBox = () => screen.getByRole('textbox', { name: 'Search food' });

describe('TextSearchPanel', () => {
  it('starts empty and validates the query before searching', async () => {
    const requests = searchReturns();
    const { user } = renderPanel();
    expect(screen.getByText('Search for food above')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Type a food to search for.')).toBeInTheDocument();
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(requests).toEqual([]);
  });

  it('searches USDA and lists results with kcal per portion', async () => {
    const requests = searchReturns();
    const { user } = renderPanel();

    await user.type(searchBox(), '  rice {Enter}');
    expect(await screen.findByRole('progressbar', { name: 'Searching' })).toBeInTheDocument();

    const results = await screen.findByRole('list', { name: 'Search results' });
    expect(within(results).getAllByRole('listitem')).toHaveLength(2);
    expect(within(results).getByText('130 kcal / 100 g')).toBeInTheDocument();
    expect(within(results).getByText('E2E Foods · 140 kcal / 85 g')).toBeInTheDocument();
    expect(within(results).getAllByRole('img', { name: 'Verified' })).toHaveLength(2);
    expect(requests).toEqual([{ query: 'rice', meal_type: 'lunch', use_ai_parse: false }]);
  });

  it('shows the Verified icon before the food name only on verified items', async () => {
    const unverified = buildFoodResult({
      fdc_id: null,
      food_name: 'Scanned Snack Bar',
      brand_name: 'Corner Shop',
      is_verified: false,
    });
    searchReturns([rice, unverified]);
    const { user } = renderPanel();

    await user.type(searchBox(), 'snack{Enter}');
    const results = await screen.findByRole('list', { name: 'Search results' });
    const items = within(results).getAllByRole('listitem');
    const verifiedIcon = within(items[0] as HTMLElement).getByRole('img', { name: 'Verified' });
    const foodTitle = within(items[0] as HTMLElement).getByText('Rice, white, long-grain, cooked');
    expect(verifiedIcon.compareDocumentPosition(foodTitle)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(items[0] as HTMLElement).queryByText('Verified')).not.toBeInTheDocument();
    expect(
      within(items[1] as HTMLElement).queryByRole('img', { name: 'Verified' }),
    ).not.toBeInTheDocument();
  });

  it('lets the AI parse a whole meal description', async () => {
    const requests = searchReturns([rice]);
    const { user } = renderPanel();

    await user.type(searchBox(), '2 eggs and toast');
    await user.click(screen.getByRole('button', { name: 'AI Parse' }));

    await screen.findByRole('list', { name: 'Search results' });
    expect(requests).toEqual([
      { query: '2 eggs and toast', meal_type: 'lunch', use_ai_parse: true },
    ]);
  });

  it('says when nothing was found', async () => {
    searchReturns([]);
    const { user } = renderPanel();
    await user.type(searchBox(), 'zzz{Enter}');
    expect(await screen.findByText(/No foods found for “zzz”/)).toBeInTheDocument();
  });

  it('shows the server error and retries the same search', async () => {
    let calls = 0;
    server.use(
      http.post(`${TEST_API}/food-log/text`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { detail: 'The food database is not available right now. Please try again.' },
              { status: 503 },
            )
          : HttpResponse.json([rice]);
      }),
    );
    const { user } = renderPanel();
    await user.type(searchBox(), 'rice{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('food database is not available');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('list', { name: 'Search results' })).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('marks picked foods, un-picks them on a second press and sends the picks to review', async () => {
    searchReturns();
    const { user, onReview } = renderPanel();
    await user.type(searchBox(), 'rice{Enter}');

    const riceButton = await screen.findByRole('button', {
      name: 'Add Rice, white, long-grain, cooked',
    });
    expect(riceButton).toHaveAttribute('aria-pressed', 'false');
    await user.click(riceButton);
    expect(riceButton).toHaveAttribute('aria-pressed', 'true');
    expect(riceButton.closest('li')).toHaveClass('selected');

    const chickenButton = screen.getByRole('button', { name: 'Add Chicken Strips' });
    await user.click(chickenButton);
    expect(screen.getByText('2 item(s) selected')).toBeInTheDocument();
    await user.click(chickenButton);
    expect(chickenButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('1 item(s) selected')).toBeInTheDocument();
    await user.click(chickenButton);

    expect(screen.queryByText(/ added$/)).not.toBeInTheDocument(); // the card shows it, no toast
    await user.click(screen.getByRole('button', { name: 'Review & Confirm' }));
    const [items] = onReview.mock.calls[0] as [{ foodName: string; key: string }[]];
    expect(items.map((item) => item.foodName)).toEqual([
      'Rice, white, long-grain, cooked',
      'Chicken Strips',
    ]);
  });

  it('searches in Arabic and names the foods in Arabic when the server has their names', async () => {
    useLanguageStore.getState().setLanguage('ar');
    const requests = searchReturns([
      buildFoodResult({ food_name_ar: 'أرز، أبيض، حبة طويلة، مطبوخ' }),
      chicken,
    ]);
    const { user, onReview } = renderPanel();

    await user.type(screen.getByRole('textbox', { name: 'ابحث عن طعام' }), 'رز أبيض{Enter}');
    const results = await screen.findByRole('list', { name: 'نتائج البحث' });
    expect(within(results).getByText('أرز، أبيض، حبة طويلة، مطبوخ')).toBeInTheDocument();
    expect(within(results).getByText('Chicken Strips')).toBeInTheDocument();
    expect(requests).toEqual([{ query: 'رز أبيض', meal_type: 'lunch', use_ai_parse: false }]);

    await user.click(screen.getByRole('button', { name: 'إضافة أرز، أبيض، حبة طويلة، مطبوخ' }));
    await user.click(screen.getByRole('button', { name: 'مراجعة وتأكيد' }));
    const [items] = onReview.mock.calls[0] as [{ foodName: string; foodNameAr?: string }[]];
    expect(items[0]).toMatchObject({
      foodName: 'Rice, white, long-grain, cooked',
      foodNameAr: 'أرز، أبيض، حبة طويلة، مطبوخ',
    });
  });

  it('restores the query, results and picks when the same visit comes back', async () => {
    const requests = searchReturns();
    const queryClient = createTestQueryClient();
    const first = renderPanel('visit-1', queryClient);
    await first.user.type(searchBox(), 'rice{Enter}');
    await first.user.click(await screen.findByRole('button', { name: 'Add Chicken Strips' }));
    first.view.unmount(); // off to Review & Confirm

    renderPanel('visit-1', queryClient); // Back
    expect(searchBox()).toHaveValue('rice');
    expect(screen.getByRole('list', { name: 'Search results' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Chicken Strips' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('1 item(s) selected')).toBeInTheDocument();
    expect(requests).toHaveLength(1); // the results came from the cache
  });

  it('starts empty on a new visit of the screen', async () => {
    searchReturns();
    const first = renderPanel('visit-1');
    await first.user.type(searchBox(), 'rice{Enter}');
    await first.user.click(await screen.findByRole('button', { name: 'Add Chicken Strips' }));
    first.view.unmount();

    renderPanel('visit-2');
    expect(searchBox()).toHaveValue('');
    expect(screen.getByText('Search for food above')).toBeInTheDocument();
    expect(screen.queryByText(/item\(s\) selected/)).not.toBeInTheDocument();
  });

  it('clears the query and the results', async () => {
    searchReturns();
    const { user } = renderPanel();
    await user.type(searchBox(), 'rice{Enter}');
    await screen.findByRole('list', { name: 'Search results' });

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(searchBox()).toHaveValue('');
    expect(screen.getByText('Search for food above')).toBeInTheDocument();
  });
});
