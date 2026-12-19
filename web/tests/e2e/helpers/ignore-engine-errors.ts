import type { Page } from '@playwright/test';

/**
 * Shell-only tests start the engine with a fake .dat (the real game files
 * cannot be used in CI). The engine fails on it and the shell would show its
 * error screen; this hides those errors so the test sees the normal game UI.
 * Must be called before the first page.goto().
 */
export async function ignoreEngineErrors(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.addEventListener('pinball:error', (e) => e.stopImmediatePropagation(), true);
  });
}
