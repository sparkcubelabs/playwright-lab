import { resolve } from 'node:path';
import { launch } from './dist/board/server.js';
import { connection } from './scripts/migrate.mjs';
const { host, database } = connection(process.env.LAB_PG_SOCKET, process.env.LAB_PG_DATABASE);
const port = Number(process.env.PORT ?? 43103);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
const server = await launch(
  host,
  database,
  resolve(import.meta.dirname, '../frontend/dist/board'),
  port,
  process.env.LAB_PUBLIC_ORIGIN,
);
console.log('Release Board listening on ' + server.base);
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void server.close());
