import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { preview } from 'vite';
import { createApp } from '../../apps/backend/src/app.js';
import { TaskPage } from './task-page.js';

const frontendRoot = fileURLToPath(new URL('../../apps/frontend/', import.meta.url));

interface BrowserLab {
  webURL: string;
  apiURL: string;
  api: APIRequestContext;
}

// A fresh real API and built frontend per test. No development servers are reused.
export const test = base.extend<{ lab: BrowserLab; taskPage: TaskPage }>({
  taskPage: async ({ page, lab }, use) => {
    await use(new TaskPage(page, lab.webURL));
  },
  lab: async ({ playwright }, use) => {
    await access(new URL('../../apps/frontend/dist/index.html', import.meta.url));
    const backend = createServer(createApp());
    const listening = once(backend, 'listening');
    backend.listen(0, '127.0.0.1');
    await listening;
    try {
      const address = backend.address();
      if (!address || typeof address === 'string') throw new Error('Expected API TCP address.');
      const apiURL = `http://127.0.0.1:${address.port}`;
      const frontend = await preview({
        root: frontendRoot,
        configFile: false,
        logLevel: 'error',
        preview: {
          host: '127.0.0.1',
          port: 0,
          strictPort: true,
          open: false,
          proxy: { '/api': apiURL },
        },
      });
      try {
        const address = frontend.httpServer.address();
        if (!address || typeof address === 'string') throw new Error('Expected UI TCP address.');
        const api = await playwright.request.newContext({ baseURL: apiURL, timeout: 10_000 });
        try {
          await use({ api, apiURL, webURL: `http://127.0.0.1:${address.port}` });
        } finally {
          await api.dispose();
        }
      } finally {
        await frontend.close();
      }
    } finally {
      await new Promise<void>((resolve, reject) => {
        backend.close((error) => (error ? reject(error) : resolve()));
      });
    }
  },
});

export { expect };
