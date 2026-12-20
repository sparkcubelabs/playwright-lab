import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Client } from 'pg';
import { migrate as run } from './scripts/migrate.mjs';
import { exercise } from './schema.mjs';

const [host, started, mode] = process.argv.slice(2);
assert.match(host, /^\/tmp\/lab405c3-[\w-]+\/socket$/);
const database = 'lab_smoke';
const client = new Client({ host, database, user: 'lab_owner', port: 5432,
  ssl: false, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
const checks = [];
let stage = 'identity';
async function test(name, fn) {
  stage = name;
  await fn();
  checks.push(name);
}
try {
  await client.connect();
  await test('identity', async () => {
    const { rows } = await client.query(`SELECT extract(epoch from pg_postmaster_start_time())::text AS started,
      current_database() AS db, current_user AS account, inet_server_addr() IS NULL AS local`);
    assert.deepEqual(rows, [{ started, db: database, account: 'lab_owner', local: true }]);
  });
  await exercise({
    test, restored: mode === 'restored', query: sql => client.query(sql),
    migrate: (direction,count) => run({ socket:host, database, direction, count,
      dir: join(import.meta.dirname,'migrations') }),
  });
  console.log(JSON.stringify({ checks }));
} catch (error) {
  console.log(JSON.stringify({ stage, code: error.cause?.code ?? error.code ?? error.name,
    line: Number(error.stack?.match(/schema[.]mjs:([0-9]+)/)?.[1] ?? 0), completed: checks }));
  process.exitCode = 1;
} finally {
  await client.end();
}
