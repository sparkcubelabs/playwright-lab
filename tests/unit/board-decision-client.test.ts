import assert from 'node:assert/strict';
import { test } from 'vitest';
import { decisionClient } from '../../apps/frontend/src/board/decision-client.js';
const ready = {
  status: 'readyForReview',
  empty: false,
  revision: 1,
  version: 0,
  blockers: 0,
  outstanding: [],
};
const approved = { ...ready, status: 'approved', version: 1 };
const approve = { kind: 'approve' } as const;
function reply(data: unknown = ready, tag = '"p1-r2-e1-v0"') {
  return Response.json(data, { headers: { ETag: tag } });
}
function client(...steps: (Response | Error | Promise<Response>)[]) {
  const calls: RequestInit[] = [];
  const api = decisionClient(1, 2, async (path, init) => {
    assert.equal(path, '/api/v2/projects/1/releases/2/decision');
    assert.ok(init);
    calls.push(init);
    const step = steps.shift();
    if (!step || step instanceof Error) throw new Error('offline');
    return step;
  });
  return { api, calls };
}
for (const [p, r] of [
  [0, 2],
  [1, 0],
  [-1, 2],
  [1, 0.5],
  [2147483648, 1],
  [1, 2147483648],
] as const)
  test('reject scope ' + p + '/' + r, () => assert.throws(() => decisionClient(p, r), RangeError));
test('PUT uses exact ETag and CSRF proof', async () => {
  const { api, calls } = client(reply(), reply(approved, '"p1-r2-e1-v1"'));
  const result = await api.write(await api.read(), approve, 'proof');
  assert.equal(result.state, 'saved');
  assert.deepEqual(calls[1]?.headers, {
    'Content-Type': 'application/json',
    'If-Match': '"p1-r2-e1-v0"',
    'X-CSRF-Token': 'proof',
  });
  assert.equal(calls[1]?.body, '{"kind":"approve"}');
});
test('revocation preserves reason', async () => {
  const { api, calls } = client(
    reply(approved, '"p1-r2-e1-v1"'),
    reply({ ...ready, version: 2 }, '"p1-r2-e1-v2"'),
  );
  const action = { kind: 'revoke', reason: 'Recheck evidence' } as const;
  assert.equal((await api.write(await api.read(), action, 'proof')).state, 'saved');
  assert.equal(calls[1]?.body, JSON.stringify(action));
});
for (const code of [409, 412, 500, 503, 0])
  test('reconcile without resubmitting ' + code, async () => {
    const { api, calls } = client(
      reply(),
      code ? new Response(null, { status: code }) : new Error(),
      reply({ ...ready, status: 'blocked', blockers: 1, revision: 2 }, '"p1-r2-e2-v0"'),
    );
    const previous = await api.read();
    const result = await api.write(previous, approve, 'proof');
    assert.equal(result.state, code === 412 ? 'stale' : code === 409 ? 'conflict' : 'uncertain');
    assert.ok('view' in result);
    assert.equal(result.view.snapshot.blockers, 1);
    await assert.rejects(api.write(previous, approve, 'proof'));
    assert.deepEqual(
      calls.map((c) => c.method),
      ['GET', 'PUT', 'GET'],
    );
  });
for (const code of [400, 401, 403, 404, 413, 415, 428])
  test('reject ' + code, async () => {
    const { api, calls } = client(reply(), new Response(null, { status: code }));
    assert.deepEqual(await api.write(await api.read(), approve, 'proof'), {
      state: 'rejected',
      status: code,
    });
    assert.equal(calls.length, 2);
  });
test('failed reconciliation invalidates previous view', async () => {
  const { api, calls } = client(reply(), new Error(), new Error(), reply());
  const old = await api.read();
  assert.deepEqual(await api.write(old, approve, 'proof'), { state: 'reloadRequired' });
  await assert.rejects(api.write(old, approve, 'proof'));
  await api.read();
  assert.equal(calls.length, 4);
});
test('cannot reuse another client view', async () => {
  const a = client(reply()).api,
    b = client(reply()).api;
  const old = await a.read();
  await b.read();
  await assert.rejects(b.write(old, approve, 'proof'));
});
test('no simultaneous writes or reads during write', async () => {
  const { api } = client(reply(), reply(approved, '"p1-r2-e1-v1"'));
  const view = await api.read();
  const write = api.write(view, approve, 'proof');
  await Promise.all([
    assert.rejects(api.write(view, approve, 'proof')),
    assert.rejects(api.read()),
    write,
  ]);
});
test('late read cannot replace latest', async () => {
  const { api } = client(reply(), reply());
  const old = api.read();
  await Promise.all([assert.rejects(old, /Obsolete/), api.read()]);
});
test('validation runs before writing', async () => {
  const { api, calls } = client(reply());
  const view = await api.read();
  await assert.rejects(api.write(view, approve, ' '));
  for (const reason of [' ', 'a'.repeat(501)])
    await assert.rejects(api.write(view, { kind: 'revoke', reason }, 'proof'));
  assert.equal(calls.length, 1);
});
test('bad validators and malformed snapshots are never writable', async () => {
  for (const r of [
    new Response(null, { status: 401 }),
    reply(ready, 'W/"p1-r2-e1-v0"'),
    reply(ready, '"p1-r3-e1-v0"'),
    reply(null),
    reply('x'),
    ...[
      { status: 'approved', blockers: 1 },
      { revision: -1 },
      { version: 1.5 },
      { blockers: '1' },
      { outstanding: null },
      { empty: 0 },
      { status: 'invalid' },
      { outstanding: [null] },
    ].map((d) => reply({ ...ready, ...d })),
  ])
    await assert.rejects(client(r).api.read());
});
test('show failed and pending readiness reasons', async () => {
  const outstanding = [
    { key: 'a', result: 'passed' },
    { key: 'b', result: 'pending' },
  ];
  const body = { ...ready, status: 'blocked', outstanding };
  await assert.rejects(client(reply(body)).api.read());
  assert.ok(outstanding[0]);
  outstanding[0].result = 'failed';
  assert.deepEqual((await client(reply(body)).api.read()).snapshot.outstanding, outstanding);
});
