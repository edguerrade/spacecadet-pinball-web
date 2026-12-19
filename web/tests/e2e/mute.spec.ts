import { test, expect } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test('the quick mute button silences the music without opening the menu', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  const mute = page.locator('[data-role="mute-button"]');
  await expect(mute).toBeVisible();
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    (window as any).__commands = [];
    b.command = (c: number, a: number) => (window as any).__commands.push([c, a]);
  });
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-screen="menu"]')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__commands)).toEqual([[11, 1]]);
});
