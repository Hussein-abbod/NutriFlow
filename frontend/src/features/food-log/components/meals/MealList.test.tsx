import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildDayLogs, buildFoodLog, buildLogItem } from '@/test/fixtures';
import { MealList } from './MealList';

const egg = buildLogItem({
  id: 21,
  food_name: 'Egg, whole, boiled',
  quantity: 2,
  unit: 'large egg',
  calories: 143,
  protein: 12.6,
  carbs: 0.7,
  fat: 9.5,
});
const toast = buildLogItem({
  id: 22,
  food_name: 'Whole-wheat toast',
  quantity: 2,
  unit: 'slice',
  calories: 160,
  protein: 8,
  carbs: 28,
  fat: null,
});
const day = buildDayLogs('2026-11-28', {
  breakfast: [
    buildFoodLog({
      items: [egg, toast],
      total_calories: 303,
      total_protein: 20.6,
      total_carbs: 28.7,
      total_fat: 9.5,
    }),
  ],
});

function renderList() {
  const onAdd = vi.fn();
  const onEdit = vi.fn();
  const onRemove = vi.fn();
  render(
    <MealList day={day} dailyCalories={2000} onAdd={onAdd} onEdit={onEdit} onRemove={onRemove} />,
  );
  return { onAdd, onEdit, onRemove, user: userEvent.setup() };
}

const meal = (name: string) => screen.getByRole('region', { name });

describe('MealList', () => {
  it('shows every meal on one line with its calories and nothing else', () => {
    renderList();
    expect(meal('Breakfast')).toHaveTextContent(/^Breakfast303 \/ 500 kcal$/);
    expect(meal('Lunch')).toHaveTextContent(/^Lunch0 \/ 700 kcal$/);
    expect(meal('Snack')).toHaveTextContent('0 / 200 kcal');
    expect(meal('Dinner')).toHaveTextContent('0 / 600 kcal');
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toHaveLength(4);
    expect(screen.getByRole('heading', { name: 'Breakfast' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Snack' })).toBeInTheDocument();
  });

  it('lists the foods of a logged meal with protein, carbs and fat', async () => {
    const { user } = renderList();
    await user.click(within(meal('Breakfast')).getByRole('button', { name: /Breakfast/ }));
    const table = within(meal('Breakfast')).getByRole('table', { name: 'Breakfast foods' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(4); // header, egg, toast, total
    const row = (index: number) => within(rows[index] ?? document.createElement('tr'));
    const cells = (index: number) =>
      row(index)
        .getAllByRole('cell')
        .map((cell) => cell.textContent);

    expect(row(0).getByText('Food')).toBeInTheDocument();
    expect(row(0).getByText('Protein (g)')).toBeInTheDocument();
    expect(row(1).getByRole('rowheader')).toHaveTextContent('Egg, whole, boiled2 large egg');
    expect(cells(1)).toEqual(['13', '0.7', '9.5', '143', '']);
    expect(cells(2)[2]).toBe('–');
    expect(cells(3)).toEqual(['21', '29', '9.5', '303', '']);
  });

  it('starts every meal folded and opens it from its arrow', async () => {
    const { user } = renderList();
    const toggle = within(meal('Breakfast')).getByRole('button', { name: /Breakfast/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(meal('Breakfast')).queryByRole('table')).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(meal('Breakfast')).getByRole('table')).toBeInTheDocument();

    await user.click(toggle);
    expect(within(meal('Breakfast')).queryByRole('table')).not.toBeInTheDocument();
  });

  it('brings an opened meal to the top of the screen, and not a closed one', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo');
    const { user } = renderList();
    const toggle = within(meal('Breakfast')).getByRole('button', { name: /Breakfast/ });

    await user.click(toggle);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));

    scrollTo.mockClear();
    await user.click(toggle);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('adds to and removes from a meal', async () => {
    const { user, onAdd, onRemove } = renderList();
    await user.click(screen.getByRole('button', { name: 'Log your lunch' }));
    expect(onAdd).toHaveBeenLastCalledWith('lunch');

    await user.click(within(meal('Breakfast')).getByRole('button', { name: /Breakfast/ }));
    await user.click(screen.getByRole('button', { name: 'Add food to breakfast' }));
    expect(onAdd).toHaveBeenLastCalledWith('breakfast');

    await user.click(screen.getByRole('button', { name: 'Remove Whole-wheat toast' }));
    expect(onRemove).toHaveBeenCalledWith(toast);
  });

  it('has no fold button or table for an empty meal', () => {
    renderList();
    expect(within(meal('Snack')).queryByRole('button', { name: /Snack/ })).not.toBeInTheDocument();
    expect(within(meal('Snack')).queryByRole('table')).not.toBeInTheDocument();
  });

  it('opens the editor from a food’s name and shows fractional amounts', async () => {
    const { user, onEdit } = renderList();
    await user.click(within(meal('Breakfast')).getByRole('button', { name: /Breakfast/ }));
    await user.click(screen.getByRole('button', { name: 'Edit Egg, whole, boiled: 2 large egg' }));
    expect(onEdit).toHaveBeenCalledWith(egg);
  });
});
