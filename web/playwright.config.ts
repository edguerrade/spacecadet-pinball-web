import { defineConfig } from '@playwright/test';

// In the sandbox a preinstalled Chromium is used; CI installs its own.
// Both run full Chromium (channel 'chromium'), like real browsers: the reduced
// headless shell kills the whole tab where Chromium only stops the engine.
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173/',
    channel: executablePath ? undefined : 'chromium',
    launchOptions: { executablePath },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
