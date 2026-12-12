import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { buildUser } from '@/test/fixtures';
import { profileServer } from '@/test/profileHandlers';
import { renderApp } from '@/test/renderApp';
import { server } from '@/test/server';

const dana = buildUser({
  full_name: 'Dana Flow',
  age: 30,
  food_allergies: ['Peanuts', 'Kiwi'],
  is_profile_complete: true,
});

function renderArabicProfile() {
  useLanguageStore.getState().setLanguage('ar');
  const profile = profileServer(dana);
  server.use(...profile.handlers);
  return { ...renderApp('/profile'), profile, userEvents: userEvent.setup() };
}

describe('ProfilePage in Arabic', () => {
  it('shows the cards in Arabic, with common allergies translated', async () => {
    renderArabicProfile();
    expect(await screen.findByRole('heading', { name: 'الملف الشخصي' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'الطول (سم)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تمديد الهدف (أسبوعان)' })).toBeInTheDocument();

    const allergies = within(screen.getByRole('region', { name: 'الحساسية الغذائية' }));
    // Typed allergies ("Kiwi") stay as the user wrote them.
    expect(allergies.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
      'الفول السوداني',
      'Kiwi',
    ]);
  });

  it('validates the personal information in Arabic', async () => {
    const { profile, userEvents } = renderArabicProfile();
    await userEvents.click(await screen.findByRole('button', { name: 'تعديل الملف الشخصي' }));
    const age = screen.getByRole('textbox', { name: 'العمر' });
    await userEvents.clear(age);
    await userEvents.type(age, '7');
    await userEvents.clear(screen.getByRole('textbox', { name: 'الاسم الكامل' }));
    await userEvents.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));

    expect(await screen.findByText('أدخل عمرًا صالحًا (10-100)')).toBeVisible();
    expect(screen.getByText('مطلوب')).toBeVisible();
    expect(profile.requests).toEqual([]);
  });

  it('checks the new password in Arabic', async () => {
    const { userEvents } = renderArabicProfile();
    await userEvents.click(await screen.findByRole('button', { name: 'تغيير كلمة المرور' }));
    const sheet = screen.getByRole('dialog', { name: 'تغيير كلمة المرور' });
    await userEvents.type(within(sheet).getByLabelText('كلمة المرور الجديدة'), 'short1');
    await userEvents.click(within(sheet).getByRole('button', { name: 'حفظ' }));

    expect(await within(sheet).findByText('أدخل كلمة المرور الحالية')).toBeVisible();
    expect(within(sheet).getByText('عدد الأحرف 8 على الأقل')).toBeVisible();
  });
});
