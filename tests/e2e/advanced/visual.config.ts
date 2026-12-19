import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.visual.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  updateSnapshots: 'none',
  outputDir: resolve('test-results/visual/results'),
  snapshotPathTemplate: resolve('test-results/visual/baselines/{arg}{ext}'),
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve('test-results/visual/report'), open: 'never' }],
  ],
  use: { browserName: 'chromium', deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC' },
});
