import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const evidenceRoot = process.env.SPARKCUBE_EVIDENCE_DIR ?? 'test-results';

export default defineConfig({
  testDir: './tests/e2e/advanced',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidenceRoot, 'reports/advanced/html'), open: 'never' }],
    ['junit', { outputFile: resolve(evidenceRoot, 'reports/advanced/junit.xml') }],
  ],
  outputDir: resolve(evidenceRoot, 'advanced'),
  timeout: 30_000,
  projects: [
    {
      name: 'chromium-advanced',
      use: {
        browserName: 'chromium',
        headless: true,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
  ],
});
