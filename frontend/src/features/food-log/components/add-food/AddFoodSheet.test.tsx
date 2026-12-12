import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { renderRoutes } from '@/test/renderWithProviders';
import { AddFoodSheet } from './AddFoodSheet';

function renderSheet() {
  renderRoutes({
    routes: [
      { path: '/', element: <AddFoodSheet meal="lunch" date="2026-12-07" onClose={vi.fn()} /> },
    ],
  });
  return screen.getByRole('dialog');
}

describe('AddFoodSheet', () => {
  it('offers the three ways to log food for the meal', () => {
    const sheet = renderSheet();
    expect(within(sheet).getByRole('heading', { name: 'Add Food to Lunch' })).toBeInTheDocument();
    const options = within(sheet).getAllByRole('link');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Barcode Scanner'),
      expect.stringContaining('Log by Photo'),
      expect.stringContaining('Search by Name'),
    ]);
  });

  it('speaks Arabic, right to left', () => {
    useLanguageStore.getState().setLanguage('ar');
    const sheet = renderSheet();

    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      within(sheet).getByRole('heading', { name: 'أضف طعامًا إلى الغداء' }),
    ).toBeInTheDocument();
    expect(within(sheet).getByText('اختر طريقة تسجيل الطعام')).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: /ماسح الباركود/ })).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: /البحث بالاسم/ })).toBeInTheDocument();
  });
});
