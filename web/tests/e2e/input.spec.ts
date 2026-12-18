import { test, expect } from '@playwright/test';

test('game actions can be sent to the engine (ignored safely when no game runs)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    for (const a of ['left', 'right', 'plunger', 'nudgeLeft', 'nudgeRight', 'nudgeUp']) {
      b.input(a, true);
      b.input(a, false);
    }
  });
  expect(errors).toEqual([]);
});
