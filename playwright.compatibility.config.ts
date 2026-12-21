import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const evidenceRoot = process.env.SPARKCUBE_EVIDENCE_DIR ?? 'test-results/compatibility/manual';

const wsEndpoint = process.env.LAB_WEBKIT_WS;
const remote = wsEndpoint ? { connectOptions: { wsEndpoint } } : {};

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/advanced/**',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidenceRoot, 'reports/html'), open: 'never' }],
    ['junit', { outputFile: resolve(evidenceRoot, 'reports/junit.xml') }],
  ],
  outputDir: resolve(evidenceRoot, 'browser'),
  timeout: 30_000,
  use: {
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit', ...remote } },
  ],
});
