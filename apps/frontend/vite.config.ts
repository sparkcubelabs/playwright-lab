import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiPort = Number(process.env.PORT ?? '43101');
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) throw new Error('Invalid PORT.');
const proxy = { '/api': `http://127.0.0.1:${apiPort}` };
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: 43100, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 43102, strictPort: true, proxy },
});
