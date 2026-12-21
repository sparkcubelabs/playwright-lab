import { mkdir, mkdtemp, copyFile, rm, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { inspectDirectory, migrate } from './scripts/migrate.mjs';
if (process.argv.length !== 3 || process.argv[2] !== 'up')
  throw Error('Expected board migration up');
const base = join(import.meta.dirname, 'migrations');
await inspectDirectory(base);
const temp = await mkdtemp(join(tmpdir(), 'board-schema-'));
try {
  const dir = join(temp, 'migrations');
  await writeFile(join(temp, 'package.json'), '{"type":"module"}');
  await mkdir(dir);
  for (const name of await readdir(base)) await copyFile(join(base, name), join(dir, name));
  const file = '1797760002000-sessions.js';
  await copyFile(join(import.meta.dirname, file), join(dir, file));
  const applied = await migrate({
    dir,
    socket: process.env.LAB_PG_SOCKET,
    database: process.env.LAB_PG_DATABASE,
    direction: 'up',
  });
  console.log(JSON.stringify({ applied: applied.length }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
