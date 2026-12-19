import { test, expect } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test('imported data survives a reload (IndexedDB)', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  await expect(page.locator('[data-screen="import"]')).toHaveCount(0);

  await page.reload();
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined);
  expect(await page.evaluate(() => (window as any).__pinballEngine.hasGameData())).toBe(true);
  await expect(page.locator('[data-screen="import"]')).toHaveCount(0);
});
