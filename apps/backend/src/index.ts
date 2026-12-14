import { createServer } from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? '43101');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');

const server = createServer(createApp());
server.once('error', (error) => {
  console.error(`Task API failed to listen at http://127.0.0.1:${port}:`, error);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Task API listening at http://127.0.0.1:${port}`);
});
