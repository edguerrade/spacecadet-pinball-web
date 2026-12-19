import { test, expect } from '@playwright/test';
import { ignoreEngineErrors } from './helpers/ignore-engine-errors';

function fakeDat(): Buffer {
  const b = Buffer.alloc(200);
  b.write('PARTOUT(4.0)RESOURCE', 0, 'latin1');
  return b;
}
// A tiny synthetic song (not game data): piano (program 0) plus a kick drum.
function song(): Buffer {
  const track = [0x00, 0xc0, 0x00, 0x00, 0x90, 60, 100, 0x00, 0x99, 35, 100, 0x60, 0x80, 60, 0, 0x00, 0xff, 0x2f, 0x00];
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length, ...track]);
}

test('the instruments used by the songs are downloaded before the engine starts', async ({ page }) => {
  await ignoreEngineErrors(page);
  const patchRequests: string[] = [];
  page.on('request', (r) => r.url().endsWith('.pat') && patchRequests.push(r.url()));
  await page.goto('./');
  await page.locator('input[data-input="files"]').setInputFiles([
    { name: 'PINBALL.DAT', mimeType: 'application/octet-stream', buffer: fakeDat() },
    { name: 'PINBALL.MID', mimeType: 'audio/midi', buffer: song() },
  ]);
  await page.getByRole('button', { name: /Jugar|Play/ }).click();
  await expect.poll(() => patchRequests.length).toBe(2);
  expect(patchRequests.some((u) => u.includes('000_Acoustic_Grand_Piano.pat'))).toBe(true);
  const cfg = await page.evaluate(() =>
    new TextDecoder().decode((window as any).__pinballEngine.fs.readFile('/etc/timidity/timidity.cfg')),
  );
  expect(cfg).toContain('0 Tone_000/000_Acoustic_Grand_Piano.pat');
  expect(cfg).toContain('drumset 0');
});
