import { test, expect } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test('returning from the background shows the pause menu', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  await expect(page.locator('[data-role="menu-button"]')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('[data-screen="menu"]')).toBeVisible();
});
