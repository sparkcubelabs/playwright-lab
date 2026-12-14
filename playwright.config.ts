import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/api',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: 'list',
  outputDir: 'test-results/api',
  use: { trace: 'off' },
});
