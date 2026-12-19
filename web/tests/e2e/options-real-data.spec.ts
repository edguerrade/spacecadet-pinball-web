import { test, expect, type Page } from '@playwright/test';
import { listFiles } from './helpers/game-files';

const DATA_DIR = process.env.TEST_DATA_DIR;

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
}

const state = (page: Page) => page.evaluate(() => (window as any).__pinballEngine.bridge.getState());

test.describe('with real game data: options', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');

  test('options changed in the web menu are still there after a plain reload', async ({ page }) => {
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
    const music = page.locator('input[name="musicVolume"]');
    await music.fill('30');
    await page.locator('input[name="soundVolume"]').fill('55');
    // The player count applies when a new game starts from the menu.
    await page.locator('select[name="players"]').selectOption('3');
    await page.getByRole('button', { name: /Nueva partida|New game/ }).click();
    await expect.poll(async () => (await state(page)).players).toBe(3);

    // The user then closes or reloads the tab. Saving is automatic; only wait for the
    // write the engine already started (a few ms) to finish, as any real reload would.
    await page.evaluate(() => (window as any).__pinballEngine.syncFs());
    await page.reload();
    await ready(page);
    const s = await state(page);
    expect(s.musicVolume).toBe(30);
    expect(s.soundVolume).toBe(55);
    expect(s.players).toBe(3);
  });
});
