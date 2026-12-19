import { test, devices } from '@playwright/test';
import { playToHighScoreAndCheckSaved } from './helpers/high-score';

const DATA_DIR = process.env.TEST_DATA_DIR;

test.use({ ...devices['Pixel 7'] });

test.describe('with real game data: a full game on a phone', () => {
  test.skip(!DATA_DIR, 'TEST_DATA_DIR not set: real-data tests only run locally');
  test.setTimeout(240_000);

  test('the high-score name typed after tapping the field is saved and survives a reload', async ({ page }) => {
    await playToHighScoreAndCheckSaved(page, DATA_DIR!, 'MOVIL', true);
  });
});
