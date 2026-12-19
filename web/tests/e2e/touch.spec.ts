import { test, expect, devices } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}

test.use({ ...devices['Pixel 7'] });

// First visit on a touch screen: the "how to play" card comes first; closing it
// hands the screen to the touch controls.
async function closeHelp(page: import('@playwright/test').Page) {
  const help = page.locator('.touch-help');
  await expect(help).toBeVisible();
  await expect(page.locator('[data-action="plunger"]')).toBeHidden();
  await help.getByRole('button').tap();
  await expect(help).toHaveCount(0);
}

test('on a phone the touch controls appear and send actions to the engine', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).tap();
  await closeHelp(page);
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

test('on a phone the high-score name can be typed with the on-screen keyboard', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).tap();
  await closeHelp(page);
  await expect(page.locator('[data-action="plunger"]')).toBeVisible();
  await page.evaluate(() => {
    const b = (window as any).__pinballEngine.bridge;
    (window as any).__typed = [];
    b.typeText = (s: string) => (window as any).__typed.push(s);
    b.pressKey = (k: string) => (window as any).__typed.push(`<${k}>`);
    window.dispatchEvent(new CustomEvent('pinball:textinput', { detail: { active: true } }));
  });
  const field = page.locator('input[data-role="name-input"]');
  await expect(field).toBeVisible();
  await field.tap();
  await page.keyboard.type('ANA');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => (window as any).__typed)).toEqual(['A', 'N', 'A', '<backspace>', '<enter>']);
});

test('the "how to play" card is shown only on the first visit', async ({ page }) => {
  await ignoreEngineErrors(page);
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).tap();
  await closeHelp(page);
  await page.reload();
  await expect(page.locator('[data-action="plunger"]')).toBeVisible();
  await expect(page.locator('.touch-help')).toHaveCount(0);
});
