import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { listFiles } from './helpers/game-files';

// Runs only from tools/physics-regression.sh: it needs the user's own game
// files and an engine built with -DSCP_TEST_HOOKS=ON.
const DATA_DIR = process.env.TEST_DATA_DIR;
const FRAMES = process.env.REGRESSION_FRAMES ?? '20000';
const OUT = process.env.REGRESSION_OUT;

test.skip(!DATA_DIR || !OUT, 'TEST_DATA_DIR/REGRESSION_OUT not set: run tools/physics-regression.sh');

test('web physics regression prints its REGRESSION line', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await page.waitForFunction(() => (window as any).__pinballEngine !== undefined, null, { timeout: 15_000 });
  await page.evaluate(async (files) => {
    const engine = (window as any).__pinballEngine;
    for (const f of files) {
      const parts = f.rel.split('/');
      let dir = '/data';
      for (const p of parts.slice(0, -1)) {
        dir += '/' + p;
        if (!engine.fs.analyzePath(dir).exists) engine.fs.mkdir(dir);
      }
      engine.fs.writeFile('/data/' + f.rel, new Uint8Array(f.bytes));
    }
    await engine.syncFs();
  }, listFiles(DATA_DIR!));

  const line = new Promise<string>((resolve) =>
    page.on('console', (msg) => {
      if (msg.text().startsWith('REGRESSION ')) resolve(msg.text());
    }),
  );
  await page.goto(`./?regression=${FRAMES}`);
  const result = await line;
  expect(result).toMatch(/^REGRESSION score=\d+ ball=\d+$/);
  fs.writeFileSync(OUT!, result + '\n');
});
