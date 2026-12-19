import { test, expect, type Page } from '@playwright/test';
import { listFiles } from './helpers/game-files';

const DATA_DIR = process.env.TEST_DATA_DIR;
// Where to save screenshots for a manual look (never committed: they show the game art).
const SHOTS = process.env.TOPDOWN_SHOTS;

async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
}

async function watchLayout(page: Page) {
  await page.evaluate(() => {
    window.addEventListener('pinball:layout', (e: any) => ((window as any).__board = e.detail.board));
  });
}
const boardAspect = (page: Page) =>
  page.evaluate(() => {
    const b = (window as any).__board;
    return b ? b.w / b.h : 0;
  });

async function loadGame(page: Page) {
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
  await page.evaluate(async (files) => {
    const engine = (window as any).__pinballEngine;
    for (const f of files) engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
    await engine.syncFs();
  }, listFiles(DATA_DIR!));
  await page.reload();
  await watchLayout(page);
  await ready(page);
}

test.describe('with real game data: top-down view', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');

  test('the top-down view switch changes the shape of the board and is kept after a reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await loadGame(page);
    // The board's own shape: 375 x 416.
    await expect.poll(() => boardAspect(page)).toBeCloseTo(375 / 416, 1);

    await page.locator('[data-role="menu-button"]').click();
    await page.locator('input[name="topDown"]').click();
    await page.getByRole('button', { name: /Continuar|Continue/ }).click();
    // Seen from above the table is narrower than it is tall.
    await expect.poll(() => boardAspect(page)).toBeCloseTo(0.58, 1);
    if (SHOTS) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/topdown-desktop.png` });
    }

    await page.evaluate(() => (window as any).__pinballEngine.syncFs());
    await page.reload();
    await watchLayout(page);
    await ready(page);
    await expect.poll(() => boardAspect(page)).toBeCloseTo(0.58, 1);
    await page.locator('[data-role="menu-button"]').click();
    await expect(page.locator('input[name="topDown"]')).toBeChecked();

    await page.locator('input[name="topDown"]').click();
    await page.getByRole('button', { name: /Continuar|Continue/ }).click();
    await expect.poll(() => boardAspect(page)).toBeCloseTo(375 / 416, 1);
  });

  test('on a phone in portrait the top-down board takes the full width under a compact panel', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await loadGame(page);
    await page.locator('.touch-help button').click().catch(() => {});
    await page.locator('[data-role="menu-button"]').click();
    await page.locator('input[name="topDown"]').click();
    await page.getByRole('button', { name: /Continuar|Continue/ }).click();
    await expect.poll(() => boardAspect(page)).toBeCloseTo(0.58, 1);
    const b = await page.evaluate(() => (window as any).__board);
    expect(b.y + b.h).toBeCloseTo(844, 0);
    // The compact score panel leaves the table the full width of the phone.
    expect(b.w).toBeCloseTo(390, 0);
    expect(b.x).toBeCloseTo(0, 0);
    if (SHOTS) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/topdown-phone.png` });
    }
    await ctx.close();
  });
});
