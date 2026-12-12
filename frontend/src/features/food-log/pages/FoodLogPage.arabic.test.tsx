import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { sessionHandlers } from '@/test/authHandlers';
import { buildDayLogs, buildFoodLog, buildLogItem, buildUser } from '@/test/fixtures';
import { foodLogHandlers } from '@/test/foodLogHandlers';
import { renderApp } from '@/test/renderApp';
import { server } from '@/test/server';
import { toIsoDay } from '../model/dates';

const today = toIsoDay(new Date());
const items = [
  buildLogItem({ id: 11, food_name: 'Rice, white, cooked', quantity: 200, unit: 'g' }),
  buildLogItem({
    id: 12,
    food_name: 'Egg, whole',
    food_name_ar: 'بيض، كامل',
    quantity: 2,
    unit: 'large egg',
  }),
];

describe('FoodLogPage in Arabic', () => {
  it('shows the day, the gauge and the meals in Arabic, right to left', async () => {
    useLanguageStore.getState().setLanguage('ar');
    server.use(
      ...sessionHandlers(buildUser({ is_profile_complete: true, daily_calories_target: 2000 })),
      ...foodLogHandlers({
        [today]: buildDayLogs(today, { breakfast: [buildFoodLog({ id: 1, items })] }),
      }),
    );
    renderApp('/food-log');

    expect(await screen.findByRole('heading', { name: 'NutriFlow سجل الطعام' })).toBeVisible();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    const days = within(screen.getByRole('group', { name: 'اختر يومًا' })).getAllByRole('button');
    expect(days[3]).toHaveAccessibleName(/، اليوم$/);
    expect(screen.getByRole('region', { name: 'المتبقي من السعرات' })).toBeInTheDocument();

    const breakfast = await screen.findByRole('region', { name: 'الفطور' });
    await userEvent.click(within(breakfast).getByRole('button', { name: /^الفطور/ }));
    expect(within(breakfast).getByText('200 غ')).toBeInTheDocument();
    expect(within(breakfast).getByRole('button', { name: 'أضف طعامًا إلى الفطور' })).toBeVisible();
    expect(within(breakfast).getByRole('button', { name: 'إزالة بيض، كامل' })).toBeVisible();
    expect(within(breakfast).getByText('بيض، كامل')).toBeVisible();
    expect(within(breakfast).getByText('Rice, white, cooked')).toBeVisible(); // no Arabic name
    expect(screen.getByRole('region', { name: 'الغداء' })).not.toHaveTextContent(
      'لم تُسجَّل أي أطعمة بعد',
    );
  });
});
