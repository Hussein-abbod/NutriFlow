import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { FoodSource } from '../../store/textSearchSession';
import { FoodSourceTabs } from './FoodSourceTabs';

function Harness() {
  const [value, setValue] = useState<FoodSource>('search');
  return <FoodSourceTabs value={value} onChange={setValue} idPrefix="tabs" />;
}

describe('FoodSourceTabs', () => {
  it('shows Search, Recent and My Foods with the open one selected', () => {
    render(<Harness />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Search', 'Recent', 'My Foods']);
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Recent' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tab', { name: 'Recent' })).toHaveAttribute(
      'aria-controls',
      'tabs-recent-panel',
    );
  });

  it('opens a tab on click', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('tab', { name: 'My Foods' }));
    expect(screen.getByRole('tab', { name: 'My Foods' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'false');
  });

  it('moves between tabs with the arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Recent' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Recent' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'My Foods' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'My Foods' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true');
  });
});
