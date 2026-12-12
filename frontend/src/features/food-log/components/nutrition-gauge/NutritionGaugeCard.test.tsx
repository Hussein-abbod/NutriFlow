import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { summarizeNutrition } from '../../model/nutrients';
import { NutritionGaugeCard } from './NutritionGaugeCard';

const targets = {
  daily_calories_target: 2000,
  daily_protein_target: 150,
  daily_carbs_target: 250,
  daily_fat_target: 70,
};

function renderCard(eaten = { calories: 500, protein: 45, carbs: 100, fat: 80 }) {
  const summary = summarizeNutrition(targets, {
    total_calories: eaten.calories,
    total_protein: eaten.protein,
    total_carbs: eaten.carbs,
    total_fat: eaten.fat,
  });
  return render(<NutritionGaugeCard summary={summary} />);
}

const card = (name: string) => screen.getByRole('region', { name });
const ring = () => screen.getByRole('progressbar');

describe('NutritionGaugeCard', () => {
  it('shows calories left in the big ring and the three macros below', () => {
    renderCard();
    const calories = card('Calories remaining');
    expect(within(calories).getByRole('progressbar', { name: 'Calories eaten' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(calories).toHaveTextContent('1500kcal left');
    expect(within(calories).getByText('25%')).toBeInTheDocument();
    expect(calories).not.toHaveTextContent('500 of 2000 kcal eaten');
    expect(within(calories).getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '500 of 2000 kcal eaten',
    );

    const macros = within(screen.getByRole('group', { name: 'Macros' })).getAllByRole('button');
    expect(macros.map((dial) => dial.getAttribute('aria-label'))).toEqual([
      'Protein: 45 of 150 g',
      'Carbs: 100 of 250 g',
      'Fat: 80 of 70 g',
    ]);
    expect(macros[0]).toHaveTextContent('30%');
    expect(macros.every((dial) => dial.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Show calories' })).not.toBeInTheDocument();
  });

  it('moves a pressed macro into the big ring and back', async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(screen.getByRole('button', { name: /^Protein/ }));
    expect(card('Protein remaining')).toHaveTextContent('105g left');
    expect(ring()).toHaveAccessibleName('Protein eaten');
    expect(ring()).toHaveAttribute('aria-valuetext', '45 of 150 g eaten');
    expect(screen.getByRole('button', { name: /^Protein/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /^Protein/ }));
    expect(card('Calories remaining')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Carbs/ }));
    await user.click(screen.getByRole('button', { name: 'Show calories' }));
    expect(card('Calories remaining')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Carbs/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('says how far over the goal a nutrient is', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole('button', { name: /^Fat/ }));
    expect(card('Fat remaining')).toHaveTextContent('10g over');
    expect(within(card('Fat remaining')).getAllByText('114%')).toHaveLength(2); // ring badge + dial
    expect(ring()).toHaveAttribute('aria-valuenow', '100');
  });
});
