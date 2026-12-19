import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { listFiles } from './helpers/game-files';

const DATA_DIR = process.env.TEST_DATA_DIR;

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
}
const state = (page: Page) => page.evaluate(() => (window as any).__pinballEngine.bridge.getState());

test.describe('with real game data: backup', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');

  test('a saved backup brings back the options it was made with', async ({ page }) => {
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
    await page.locator('input[name="soundVolume"]').fill('35');
    await expect.poll(async () => (await state(page)).soundVolume).toBe(35);

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Guardar copia|Save backup/ }).click();
    const file = await (await download).path();
    const text = fs.readFileSync(file, 'utf8');
    const backup = JSON.parse(text);
    expect(backup.format).toBe('scp-backup');
    // Only settings: the game files are never in a backup.
    expect(text).not.toMatch(/PINBALL\.DAT/i);

    await page.locator('input[name="soundVolume"]').fill('80');
    await expect.poll(async () => (await state(page)).soundVolume).toBe(80);

    page.once('dialog', (d) => d.accept());
    await page.locator('input[data-role="backup-file"]').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.waitForEvent('load');
    await ready(page);
    expect((await state(page)).soundVolume).toBe(35);
  });
});
