import { test } from 'vitest';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { derive, sessions as startSessions, Throttled } from '../../apps/backend/src/board/auth.js';

test('password verification is repeatable and salt dependent', async () => {
  const salt = randomBytes(16),
    password = randomBytes(20).toString('hex');
  const a = await derive(password, salt);
  assert.equal(a.length, 64);
  assert.deepEqual(await derive(password, salt), a);
  assert.notDeepEqual(await derive(password, randomBytes(16)), a);
});
test('unknown principal cannot establish a session', async () => {
  const auth = sessions({ query: async () => ({ rows: [] }) });
  assert.equal(await auth.login('unknown', 'bad', ''), null);
});
test('missing session does not query storage', async () => {
  assert.equal(await sessions({ query: () => assert.fail() }).current(''), null);
});
test('wrong password never inserts a session', async () => {
  const auth = sessions({
    query: async (sql: string) => {
      assert.match(sql, /^SELECT/);
      return { rows: [{ id: 1, salt: randomBytes(16), verifier: Buffer.alloc(64) }] };
    },
  });
  assert.equal(await auth.login('qa', 'wrong', ''), null);
});
test('two logins rotate the bearer value and CSRF proof, only digests reach storage', async () => {
  const salt = randomBytes(16),
    password = randomBytes(20).toString('hex');
  const verifier = await derive(password, salt),
    stored: Buffer[] = [];
  const auth = sessions({
    query: async (sql: string, args: unknown[]) => {
      if (sql.startsWith('SELECT')) return { rows: [{ id: 1, salt, verifier }] };
      assert.ok(Buffer.isBuffer(args[1]));
      stored.push(args[1]);
      return { rowCount: 1 };
    },
  });
  const a = await auth.login('qa', password, '');
  assert.ok(a);
  const b = await auth.login('qa', password, a.sid);
  assert.ok(b);
  assert.notEqual(a.sid, b.sid);
  assert.notEqual(a.profile.csrfToken, b.profile.csrfToken);
  assert.notEqual(stored[0]?.toString('hex'), a.sid);
  assert.notEqual(stored[1]?.toString('hex'), b.sid);
});
test('backend failure releases the concurrency slot and repeated attempts are throttled', async () => {
  const auth = sessions({
    query: async () => {
      throw Error('offline');
    },
  });
  for (let n = 0; n < 8; n++) await assert.rejects(auth.login('qa', 'secret', ''), /offline/);
  await assert.rejects(auth.login('qa', 'secret', ''), Throttled);
  await assert.rejects(auth.login('dev', 'secret', ''), /offline/);
});
test('expired session returns no principal', async () => {
  const auth = sessions({ query: async () => ({ rows: [] }) });
  assert.equal(await auth.current('expired'), null);
});
test('session lookup and logout bind the same digest', async () => {
  const args: Buffer[] = [];
  const profile = { id: 1, login: 'anna', csrfToken: 'proof' };
  const auth = sessions({
    query: async (_sql: string, params: Buffer[]) => {
      assert.ok(params[0]);
      args.push(params[0]);
      return { rows: [profile] };
    },
  });
  assert.deepEqual(await auth.current('session'), profile);
  await auth.logout('session');
  assert.equal(args.length, 2);
  assert.equal(args[0]?.length, 32);
  assert.deepEqual(args[0], args[1]);
});
test('parallel verification limit releases on error', async () => {
  let finish: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const auth = sessions({
    query: async () => {
      await pending;
      throw Error('offline');
    },
  });
  const requests = ['a', 'b'].map((login) => assert.rejects(auth.login(login, 'a', ''), /offline/));
  await assert.rejects(auth.login('third', 'a', ''), Throttled);
  finish();
  await Promise.all(requests);
  await assert.rejects(auth.login('third', 'a', ''), /offline/);
});
test('total throttle limits distinct users', async () => {
  const auth = sessions({
    query: async () => {
      throw Error('offline');
    },
  });
  for (let n = 0; n < 40; n++) await assert.rejects(auth.login(String(n), 'a', ''), /offline/);
  await assert.rejects(auth.login('overflow', 'a', ''), Throttled);
});

function sessions(db: { query: unknown }) {
  return startSessions(db as Parameters<typeof startSessions>[0]);
}
