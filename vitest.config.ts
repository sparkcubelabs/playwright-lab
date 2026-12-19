import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const evidenceRoot = process.env.SPARKCUBE_EVIDENCE_DIR ?? 'test-results';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    isolate: true,
    reporters: [
      'default',
      ['junit', { outputFile: resolve(evidenceRoot, 'reports/vitest/junit.xml') }],
    ],
    coverage: {
      provider: 'v8',
      thresholds: { lines: 95, statements: 95, functions: 95, branches: 95 },
      include: ['apps/backend/src/**/*.ts', 'apps/frontend/src/**/*.{ts,tsx}'],
      reportsDirectory: resolve(evidenceRoot, 'reports/vitest/coverage'),
      reporter: ['text', 'html', 'lcovonly', 'json-summary'],
      reportOnFailure: true,
    },
  },
});
