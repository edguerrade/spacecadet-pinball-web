import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { syntheticMsi } from '../unit/msi/fixture';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

const TEST_MSI = process.env.TEST_MSI;

test('a synthetic .msi is extracted by the built site (reader loaded on demand)', async ({ page }) => {
  await ignoreEngineErrors(page);
  const scripts: string[] = [];
  page.on('request', (r) => r.resourceType() === 'script' && scripts.push(r.url()));
  await page.goto('./');
  await expect(page.locator('[data-screen="import"]')).toBeVisible();
  expect(scripts.some((u) => /\/msi-[^/]*\.js$/.test(u))).toBe(false);

  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'pinball.msi', mimeType: 'application/x-msi', buffer: Buffer.from(syntheticMsi()) },
  ]);
  await expect(page.locator('.ok')).toBeVisible();
  expect(scripts.some((u) => /\/msi-[^/]*\.js$/.test(u))).toBe(true);
});

test.describe('with the real installer', () => {
  test.skip(!TEST_MSI, 'TEST_MSI not set: real-installer test only runs locally');

  test('importing the original .msi gives a playable game', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => window.addEventListener('pinball:error', (e) => ((window as any).__errors ??= []).push((e as CustomEvent).detail)));
    await page.goto('./');
    await page.locator('input[data-input="files"]').setInputFiles([
      { name: 'pinball.msi', mimeType: 'application/x-msi', buffer: readFileSync(TEST_MSI!) },
    ]);
    await expect(page.locator('.ok')).toContainText(/3D Pinball|Space Cadet/i);
    await page.getByRole('button', { name: /Jugar|Play/ }).click();
    await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });

    const state = () => page.evaluate(() => (window as any).__pinballEngine.bridge.getState());
    await page.waitForTimeout(8000);
    await page.keyboard.down('Space');
    await page.waitForTimeout(1000);
    await page.keyboard.up('Space');
    await page.waitForTimeout(2000);
    expect((await state()).gameMode).toBe(1);
    expect(await page.evaluate(() => (window as any).__errors ?? [])).toEqual([]);
    expect(errors).toEqual([]);

    // The extracted files were saved: no import screen after a reload.
    await page.reload();
    await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
    await expect(page.locator('[data-screen="import"]')).toHaveCount(0);
  });
});
