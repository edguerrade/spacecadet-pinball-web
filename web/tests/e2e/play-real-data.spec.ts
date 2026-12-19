import { test, expect, type Page } from '@playwright/test';
import { listFiles } from './helpers/game-files';
import { playToHighScoreAndCheckSaved } from './helpers/high-score';

const DATA_DIR = process.env.TEST_DATA_DIR;

async function waitForEngine(page: Page) {
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined, null, { timeout: 15_000 });
}

test('starting the engine without data reports the missing .dat through the bridge', async ({ page }) => {
  await page.goto('./');
  await waitForEngine(page);
  const detail = await page.evaluate(
    () =>
      new Promise<any>((resolve) => {
        window.addEventListener('pinball:error', (e) => resolve((e as CustomEvent).detail), { once: true });
        (window as any).__pinballEngine.start();
      }),
  );
  expect(detail.message).toContain('.dat');
});

test.describe('with real game data', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');

  test('a game starts, the plunger launches and nothing errors', async ({ page }) => {
    const files = listFiles(DATA_DIR!);
    await page.goto('./');
    await waitForEngine(page);
    await page.evaluate(async (files) => {
      const engine = (window as any).__pinballEngine;
      for (const f of files) {
        const parts = f.rel.split('/');
        let dir = '/data';
        for (const p of parts.slice(0, -1)) {
          dir += '/' + p;
          if (!engine.fs.analyzePath(dir).exists) engine.fs.mkdir(dir);
        }
        engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
      }
      await engine.syncFs();
    }, files);
    await page.reload();

    const errors: string[] = [];
    await page.exposeFunction('__recordError', (m: string) => errors.push(m));
    await page.evaluate(() =>
      window.addEventListener('pinball:error', (e) => (window as any).__recordError((e as CustomEvent).detail.message)),
    );
    await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 15_000 });

    const before = await page.locator('canvas').screenshot();
    await page.keyboard.down('Space');
    await page.waitForTimeout(1000);
    await page.keyboard.up('Space');
    await page.waitForTimeout(1500);
    const after = await page.locator('canvas').screenshot();
    expect(Buffer.compare(before, after)).not.toBe(0);
    expect(errors).toEqual([]);
  });
});

test.describe('with real game data: a full game', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');
  test.setTimeout(240_000);

  test('desktop: the high-score name typed in the web field is saved and survives a reload', async ({ page }) => {
    await playToHighScoreAndCheckSaved(page, DATA_DIR!, 'WEBTEST', false);
  });
});
