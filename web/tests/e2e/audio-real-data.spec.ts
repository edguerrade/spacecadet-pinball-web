import { test, expect, type Page } from '@playwright/test';
import { listFiles } from './helpers/game-files';
import { audioLevel, tapAudio } from './helpers/audio-level';
import { Command } from '../../src/bridge';

// Needs the user's own game files (TEST_DATA_DIR); skipped in CI.
const DATA_DIR = process.env.TEST_DATA_DIR;
test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');
test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'], executablePath: process.env.PW_CHROMIUM_PATH || undefined } });

async function startWithData(page: Page) {
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
  await page.evaluate(async (files) => {
    const engine = (window as any).__pinballEngine;
    for (const f of files) engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
    await engine.syncFs();
  }, listFiles(DATA_DIR!));
  await page.reload();
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
}

const command = (page: Page, c: Command, a: number) =>
  page.evaluate(([c, a]) => (window as any).__pinballEngine.bridge.command(c, a), [c, a] as const);

test('music is audible, follows the volume and the mute button keeps it silent', async ({ page, context }) => {
  test.setTimeout(90_000);
  await tapAudio(context);
  await startWithData(page);
  await command(page, Command.SetSounds, 0);
  await command(page, Command.SetMusic, 1);
  await page.waitForTimeout(2000);
  const full = await audioLevel(page, 3000);
  expect(full).toBeGreaterThan(0.005);

  await command(page, Command.SetMusicVolume, 20);
  await page.waitForTimeout(500);
  const low = await audioLevel(page, 3000);
  expect(low).toBeGreaterThan(0);
  expect(low).toBeLessThan(full * 0.6);

  await command(page, Command.SetMusicVolume, 100);
  await page.locator('[data-role="mute-button"]').click();
  await page.waitForTimeout(500);
  expect(await audioLevel(page, 2000)).toBe(0);
  await page.locator('[data-role="mute-button"]').click();
  await page.waitForTimeout(500);
  expect(await audioLevel(page, 2000)).toBeGreaterThan(0.005);
});
