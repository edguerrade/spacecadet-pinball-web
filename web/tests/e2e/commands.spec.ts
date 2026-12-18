import { test, expect } from '@playwright/test';

test('engine state and commands are reachable from the shell', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
  const state = await page.evaluate(
    () =>
      new Promise<any>((resolve) => {
        const engine = (window as any).__pinballEngine;
        // Without data the engine stops after reporting the missing .dat; options are loaded by then.
        window.addEventListener('pinball:error', () => resolve(engine.bridge.getState()), { once: true });
        engine.start();
      }),
  );
  expect(state.languages.length).toBe(24);
  expect(state.languages.find((l: any) => l.short === 'es')).toBeTruthy();
  expect(state.soundVolume).toBe(100);
  expect(state.highScores.length).toBe(5);
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    for (let c = 0; c <= 6; c++) b.command(c, 1); // no table loaded: must be ignored safely
    b.command(10, 1);
    b.command(99, 1);
  });
  expect(errors).toEqual([]);
});
