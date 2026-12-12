import { expect, test } from '@playwright/test';
import { signUpAndOnboard } from './helpers';

/**
 * Real backend + MySQL; the coach's food parser is the fixed fake of backend/tests/e2e_server.py:
 * "I ate …" reports 2 eggs and a cup of rice. Catalog: hard-boiled egg 155 kcal / 100 g (large
 * egg 50 g), cooked rice 130 kcal / 100 g (cup 158 g) → 155 + 205.4 = 360 kcal.
 */
const EGG = 'Egg, whole, cooked, hard-boiled';
const RICE = 'Rice, white, long-grain, cooked';

test('tell the coach what you ate → check the found food → add it to a meal', async ({ page }) => {
  await signUpAndOnboard(page, 'Cora Chat');
  await page.getByRole('link', { name: 'AI Coach' }).click();

  await page
    .getByRole('textbox', { name: 'Message Coach AI' })
    .fill('I ate 2 eggs and a cup of rice');
  await page.getByRole('button', { name: 'Send message' }).click();

  const card = page.getByRole('region', { name: 'Food to add' });
  await expect(card).toBeVisible();
  const found = card.getByRole('list', { name: 'Found food' }).getByRole('listitem');
  await expect(found).toHaveCount(2);
  await expect(found.nth(0)).toContainText(EGG);
  await expect(found.nth(0)).toContainText('155 kcal');
  await expect(found.nth(0)).toContainText('= 100 g');
  await expect(found.nth(1)).toContainText(RICE);
  await expect(found.nth(1)).toContainText('= 158 g');
  await expect(card).toContainText('360 kcal');

  // The meal depends on the time of day the test runs; pick one explicitly.
  await card.getByRole('combobox', { name: 'Adding to' }).selectOption('dinner');
  await card.getByRole('button', { name: 'Add 2 items' }).click();

  await expect(page.getByText('Added to Dinner · 360 kcal')).toBeVisible();
  await page.getByRole('link', { name: 'View log' }).click();

  await expect(page).toHaveURL(/\/food-log$/);
  const dinner = page.getByRole('region', { name: 'Dinner' });
  await dinner.getByRole('button', { name: /^Dinner/ }).click(); // meals start folded
  await expect(dinner).toContainText(EGG);
  await expect(dinner).toContainText(RICE);
});
