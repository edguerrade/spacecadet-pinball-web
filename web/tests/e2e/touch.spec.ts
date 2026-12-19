import { test, expect, devices } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test.use({ ...devices['Pixel 7'] });

test('on a phone the touch controls appear and send actions to the engine', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).tap();
  const plunger = page.locator('[data-action="plunger"]');
  await expect(plunger).toBeVisible();
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    (window as any).__inputs = [];
    const orig = b.input;
    b.input = (a: string, d: boolean) => ((window as any).__inputs.push([a, d]), orig(a, d));
  });
  await plunger.dispatchEvent('pointerdown', { pointerId: 7, clientX: 10, clientY: 10 });
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 })));
  expect(await page.evaluate(() => (window as any).__inputs)).toEqual([
    ['plunger', true],
    ['plunger', false],
  ]);
});
