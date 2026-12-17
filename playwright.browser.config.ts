import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const evidenceRoot = process.env.SPARKCUBE_EVIDENCE_DIR ?? 'test-results';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/advanced/**',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidenceRoot, 'reports/browser/html'), open: 'never' }],
    ['junit', { outputFile: resolve(evidenceRoot, 'reports/browser/junit.xml') }],
  ],
  outputDir: resolve(evidenceRoot, 'browser'),
  timeout: 30_000,
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        headless: true,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
  ],
});
