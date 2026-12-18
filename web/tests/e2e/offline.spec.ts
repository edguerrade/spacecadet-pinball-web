import { test, expect } from '@playwright/test';

test('after the first visit the app loads without a connection', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Wait until the service worker controls the page (precache complete).
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-screen="import"]')).toBeVisible({ timeout: 15_000 });
});

test('the web app manifest is installable', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest.name).toBe('Space Cadet Pinball Web');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('./');
  expect(manifest.icons.some((i: any) => i.sizes === '512x512')).toBe(true);
  expect(manifest.icons.some((i: any) => i.purpose === 'maskable')).toBe(true);
});
