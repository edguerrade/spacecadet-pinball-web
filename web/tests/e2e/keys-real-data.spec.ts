import { test, expect, type Page } from '@playwright/test';
import { listFiles } from './helpers/game-files';

const DATA_DIR = process.env.TEST_DATA_DIR;

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
}
const keyNames = (page: Page) => page.locator('[data-role="key-name"]').allTextContents();

test.describe('with real game data: keys', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');

  test('keys changed in the web menu are captured by the engine, swapped when taken, and kept after a reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('./');
    await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
    await page.evaluate(async (files) => {
      const engine = (window as any).__pinballEngine;
      for (const f of files) engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
      await engine.syncFs();
    }, listFiles(DATA_DIR!));
    await page.reload();
    await ready(page);

    await page.locator('[data-role="menu-button"]').click();
    expect((await keyNames(page)).slice(0, 3)).toEqual(['Z', '/', 'Space']);

    const change = page.locator('[data-role="key-change"]');
    // Left flipper -> A
    await change.nth(0).click();
    await page.keyboard.press('a');
    await expect.poll(() => keyNames(page)).toEqual(['A', '/', 'Space', 'X', '.', 'Up']);

    // Escape cancels
    await change.nth(1).click();
    await page.keyboard.press('Escape');
    await expect(change.nth(1)).toHaveText(/Cambiar|Change/);
    expect((await keyNames(page))[1]).toBe('/');

    // Taking the plunger's key: the two swap
    await change.nth(0).click();
    await page.keyboard.press('Space');
    await expect.poll(() => keyNames(page)).toEqual(['Space', '/', 'A', 'X', '.', 'Up']);

    await page.evaluate(() => (window as any).__pinballEngine.syncFs());
    await page.reload();
    await ready(page);
    await page.locator('[data-role="menu-button"]').click();
    expect(await keyNames(page)).toEqual(['Space', '/', 'A', 'X', '.', 'Up']);

    await page.getByRole('button', { name: /Teclas originales|Original keys/ }).click();
    await expect.poll(() => keyNames(page)).toEqual(['Z', '/', 'Space', 'X', '.', 'Up']);
  });
});
