import { test, expect } from '@playwright/test';

test('without game data the import screen is shown and the page has no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('[data-screen="import"]')).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);
});
