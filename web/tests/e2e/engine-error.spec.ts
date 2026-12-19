import { test, expect } from '@playwright/test';

// A .dat with the right signature but no content passes the import check;
// the engine then fails while loading it.
function damagedDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test('a damaged .dat shows a translated error with the option to delete the data', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: damagedDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  const error = page.locator('[data-role="engine-error"]');
  await expect(error).toBeVisible({ timeout: 15_000 });
  await expect(error).toHaveText(/datos del juego|game data/i);
  await expect(page.getByRole('button', { name: /Borrar datos del juego|Delete game data/ })).toBeVisible();
});
