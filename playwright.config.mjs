import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser',
  outputDir: 'test-results/artifacts',
  fullyParallel: false,
  workers: 1,
  projects: ['chromium', 'firefox', 'webkit'].map((name) => ({ name, use: { browserName: name } })),
  timeout: 120_000,
  use: {
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    baseURL: 'http://127.0.0.1:4322',
    browserName: 'chromium',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview --port 4322',
    url: 'http://127.0.0.1:4322/en/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'test-results/report' }]],
});
