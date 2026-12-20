import { join } from 'node:path';
import { migrate } from './migrate.mjs';

const [action, ...extra] = process.argv.slice(2);
if (extra.length || !['up', 'down-one'].includes(action)) {
  console.error('Usage: npm run db:migrate -- up|down-one');
  process.exitCode = 2;
} else {
  try {
    const changes = await migrate({
      dir: join(import.meta.dirname, '..', 'migrations'),
      socket: process.env.LAB_PG_SOCKET,
      database: process.env.LAB_PG_DATABASE,
      ...(action === 'up' ? { direction: 'up' } : { direction: 'down', count: 1 }),
    });
    console.log(JSON.stringify({ action, applied: changes.length }));
  } catch (error) {
    const code = String(error?.code ?? '');
    console.error('Migration failed', /^[A-Z0-9_]{2,30}$/.test(code) ? code : 'CHECK_CONFIGURATION');
    process.exitCode = 1;
  }
}
