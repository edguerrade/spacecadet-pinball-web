import { test, expect } from '@playwright/test';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test.use({ locale: 'es-ES' });

test('choosing a valid 3D Pinball set shows the detected screen', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
    { name: 'SOUND1.WAV', mimeType: 'audio/wav', buffer: Buffer.from('x') },
    { name: 'PINBALL.MID', mimeType: 'audio/midi', buffer: Buffer.from('x') },
  ]);
  await expect(page.getByText('Datos de 3D Pinball detectados')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
});

test('an invalid .dat shows a translated error', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: Buffer.from('not a real dat file at all') },
  ]);
  await expect(page.locator('[data-role="error"]')).toContainText('no es un archivo de datos válido');
});

test.describe('English', () => {
  test.use({ locale: 'en-US' });
  test('the import screen is in English', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Space Cadet Pinball' })).toBeVisible();
    await expect(page.getByText('Your files never leave your device.')).toBeVisible();
  });
});
