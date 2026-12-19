import { test, expect } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test('on desktop the high-score name field appears focused and forwards what is typed', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  await expect(page.locator('[data-role="menu-button"]')).toBeVisible();
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    (window as any).__typed = [];
    b.typeText = (s: string) => (window as any).__typed.push(s);
    b.pressKey = (k: string) => (window as any).__typed.push(`<${k}>`);
    window.dispatchEvent(new CustomEvent('pinball:textinput', { detail: { active: true } }));
  });
  const field = page.locator('input[data-role="name-input"]');
  await expect(field).toBeVisible();
  await expect(field).toBeFocused();
  await page.keyboard.type('Ed');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => (window as any).__typed)).toEqual(['E', 'd', '<enter>']);
});
