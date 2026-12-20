import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'workspace.spec.mjs',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 30000,
  expect: { timeout: 10000 },
  reporter: [['list'], ['json', { outputFile: fileURLToPath(new URL('../../test-results/storybook/report.json', import.meta.url)) }]],
  outputDir: fileURLToPath(new URL('../../test-results/storybook/artifacts', import.meta.url)),
  use: {
    browserName: 'chromium',
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 900 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  },
});
