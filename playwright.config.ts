import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const evidenceRoot = process.env.SPARKCUBE_EVIDENCE_DIR ?? 'test-results';

export default defineConfig({
  testDir: './tests/api',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidenceRoot, 'reports/api/html'), open: 'never' }],
    ['junit', { outputFile: resolve(evidenceRoot, 'reports/api/junit.xml') }],
  ],
  outputDir: resolve(evidenceRoot, 'api'),
  use: { trace: 'off' },
});
