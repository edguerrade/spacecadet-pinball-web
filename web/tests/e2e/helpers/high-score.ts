import { expect, type Page } from '@playwright/test';
import { listFiles } from './game-files';

// Plays a whole game by launching each ball and never flipping, until the high-score
// name field shows up. Then types the name the way the device would and checks that
// the score is saved and still there after a reload.
export async function playToHighScoreAndCheckSaved(page: Page, dataDir: string, name: string, tap: boolean) {
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined, null, { timeout: 15_000 });
  await page.evaluate(async (files) => {
    const engine = (window as any).__pinballEngine;
    for (const f of files) engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
    await engine.syncFs();
  }, listFiles(dataDir));
  await page.reload();
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });

  const nameField = page.locator('input[data-role="name-input"]');
  const deadline = Date.now() + 200_000;
  while (!(await nameField.isVisible()) && Date.now() < deadline) {
    await page.keyboard.down('Space');
    await page.waitForTimeout(1200);
    await page.keyboard.up('Space');
    await page.waitForTimeout(3000);
  }
  await expect(nameField).toBeVisible();
  if (tap) await nameField.tap();
  await expect(nameField).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(nameField).toBeHidden();

  const names = () =>
    page.evaluate(() => (window as any).__pinballEngine.bridge.getState().highScores.map((h: any) => h.name));
  await expect.poll(names).toContain(name);
  // The save to IndexedDB is asynchronous: give it a moment before reloading.
  await page.waitForTimeout(1000);
  await page.reload();
  await page.waitForFunction(() => (window as any).__pinballReady === true, null, { timeout: 20_000 });
  expect(await names()).toContain(name);
}
