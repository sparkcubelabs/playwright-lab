import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { connection, inspectDirectory, migrate } from '../../apps/backend/scripts/migrate.mjs';

for (const socket of [undefined, 'localhost', '/', '/tmp/../tmp', '/tmp/', '/tmp/\0bad']) {
  test('reject socket ' + JSON.stringify(socket), () => {
    assert.throws(() => connection(socket, 'lab_demo'), /socket directory/);
  });
}
for (const db of [undefined, 'postgres', 'lab_', 'lab_1', 'lab_db;drop', 'lab_' + 'a'.repeat(60)]) {
  test('reject database ' + db, () => {
    assert.throws(() => connection('/tmp', db), /database name/);
  });
}
test('fixed connection settings', () => {
  assert.deepEqual(connection('/tmp', 'lab_demo'), {
    host: '/tmp',
    database: 'lab_demo',
    user: 'lab_owner',
    port: 5432,
    ssl: false,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 5000,
  });
});

async function folder(t) {
  const path = await mkdtemp(join(tmpdir(), 'lab-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

const file = '1797000000000-first.js';
test('reject empty directory', async (t) => {
  await assert.rejects(inspectDirectory(await folder(t)), /No migrations/);
});
test('reject unrelated file', async (t) => {
  const dir = await folder(t);
  await writeFile(join(dir, '.env'), '');
  await assert.rejects(inspectDirectory(dir), /Invalid migration/);
});
test('reject duplicate timestamp', async (t) => {
  const dir = await folder(t);
  await writeFile(join(dir, file), '');
  await writeFile(join(dir, '1797000000000-second.js'), '');
  await assert.rejects(inspectDirectory(dir), /duplicate timestamp/);
});
test('reject linked migration', async (t) => {
  const dir = await folder(t);
  await symlink('/missing', join(dir, file));
  await assert.rejects(inspectDirectory(dir), /Invalid migration/);
});

const base = { socket: '/tmp', database: 'lab_demo', direction: 'up' };
for (const options of [{ direction: 'redo' }, { direction: 'down' }, { count: 2 }, { count: 0 }]) {
  test('reject ' + JSON.stringify(options), async () => {
    await assert.rejects(migrate({ ...base, ...options }), /step/);
  });
}

test('reject regular file in place of a socket before loading pg', async (t) => {
  const dir = await folder(t);
  const socket = await folder(t);
  await writeFile(join(dir, file), '');
  await writeFile(join(socket, '.s.PGSQL.5432'), '');
  await assert.rejects(migrate({ ...base, socket, dir }), /Unix socket/);
});

async function setup(t, overrides = {}, failure = '') {
  const dir = await folder(t);
  const socket = await folder(t);
  await writeFile(join(dir, file), '');
  const calls = [];
  class Client {
    async connect() {
      calls.push('connect');
      if (failure === 'connect') throw new Error(failure);
    }
    async query() {
      calls.push('query');
      const row = { db: 'lab_demo', role: 'lab_owner', local: true, elevated: false };
      return { rows: [{ ...row, ...overrides }] };
    }
    async end() {
      calls.push('end');
    }
  }
  async function runner(options) {
    calls.push('runner');
    assert.ok(options.dbClient instanceof Client);
    assert.equal(options.singleTransaction, true);
    assert.equal(options.checkOrder, true);
    assert.equal(options.schema, 'public');
    assert.equal(options.migrationsTable, 'lab_history');
    if (failure === 'runner') throw new Error(failure);
    return options;
  }
  const run = (extra) => migrate({ ...base, socket, dir, ...extra }, () => ({ Client, runner }));
  return { calls, run };
}

test('apply pending migrations and end session', async (t) => {
  const { run, calls } = await setup(t);
  const options = await run();
  assert.equal(options.direction, 'up');
  assert.equal(options.count, undefined);
  assert.deepEqual(calls, ['connect', 'query', 'runner', 'end']);
});
test('roll back only one migration', async (t) => {
  const { run } = await setup(t);
  const options = await run({ direction: 'down', count: 1 });
  assert.equal(options.direction, 'down');
  assert.equal(options.count, 1);
});
for (const row of [{ db: 'other' }, { role: 'postgres' }, { elevated: true }, { local: false }]) {
  test('refuse session ' + JSON.stringify(row), async (t) => {
    const { run, calls } = await setup(t, row);
    await assert.rejects(run(), /Unexpected migration session/);
    assert.deepEqual(calls, ['connect', 'query', 'end']);
  });
}
for (const failure of ['connect', 'runner']) {
  test('end client on ' + failure + ' failure', async (t) => {
    const { run, calls } = await setup(t, {}, failure);
    await assert.rejects(run(), new RegExp(failure));
    assert.equal(calls.at(-1), 'end');
  });
}
for (const args of [[], ['down'], ['down-one', '2'], ['up']]) {
  test('CLI fails closed ' + JSON.stringify(args), () => {
    const result = spawnSync(process.execPath, ['apps/backend/scripts/db.mjs', ...args], {
      env: { DATABASE_URL: 'do-not-print', PGHOST: 'do-not-print' },
      encoding: 'utf8',
    });
    assert.equal(result.status, args[0] === 'up' ? 1 : 2);
    assert.doesNotMatch(result.stderr, /do-not-print/);
  });
}
