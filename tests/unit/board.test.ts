import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { openBoard } from '../../apps/backend/src/storage/board.js';

vi.mock('pg', () => ({
  Pool: class {
    on() {}
    async connect() {
      return session;
    }
    async end() {
      closed = true;
    }
  },
}));

let closed = false;
let session: ReturnType<typeof fake>;

function fake(
  role: string,
  options: {
    missing?: string;
    fail?: string;
    broken?: boolean;
    active?: boolean;
    blocked?: boolean;
  },
) {
  const events: string[] = [];
  const params: unknown[][] = [];
  return {
    events,
    params,
    release(discard: boolean) {
      events.push(discard ? 'discard' : 'release');
    },
    async query(sql: string, values: unknown[] = []) {
      const text = sql.trim().replace(/\s+/g, ' ');
      events.push(text);
      params.push(values);
      if (options.fail && text.includes(options.fail)) throw new Error('injected');
      if (options.broken && text === 'ROLLBACK') throw new Error('broken');
      if (options.missing && text.includes(options.missing)) return { rows: [] };
      if (text.startsWith('SELECT role')) return { rows: [{ role }] };
      if (text.startsWith('SELECT evidence_revision')) return { rows: [current] };
      if (text.startsWith('INSERT INTO candidates') || text.startsWith('INSERT INTO defects'))
        return { rows: [{ id: 7 }] };
      if (text.startsWith('SELECT result')) return { rows: [{ result: 'pending' }] };
      if (text.startsWith('SELECT check_key'))
        return {
          rows: [{ key: 'unit', mandatory: true, result: options.blocked ? 'pending' : 'passed' }],
        };
      if (text.includes('FROM defects') && text.includes('AND id=$3'))
        return {
          rows: [{ projectId: '1', claimant: null, fix: null, state: 'open', blocking: true }],
        };
      if (text.startsWith('SELECT revision') && options.active) return { rows: [{ revision: 2 }] };
      return { rows: [] };
    },
  };
}

const current = { revision: 2, version: 3 };
const ref = { project: 1, actor: 8, candidate: 7 };
const issue = { title: 'retry', severity: 'low', blocking: true };
const approve = { kind: 'approve' } as const;
function setup(role = 'qa', opts: Parameters<typeof fake>[1] = {}) {
  session = fake(role, opts);
  return openBoard('/tmp/lab', 'lab_demo', () => {});
}
function committed() {
  assert.match(session.events.at(-3) ?? '', /^INSERT INTO audit_events/);
  assert.deepEqual(session.events.slice(-2), ['COMMIT', 'release']);
}
function rolledBack() {
  assert.deepEqual(session.events.slice(-2), ['ROLLBACK', 'release']);
}
test('reject network configuration', () =>
  assert.throws(() => openBoard('db', 'lab_x', () => {}), /configuration/));
test('reject non-lab database', () =>
  assert.throws(() => openBoard('/tmp', 'postgres', () => {}), /configuration/));
test('end the pool', async () => {
  await setup().close();
  assert.ok(closed);
});
test('copy checks before auditing creation', async () => {
  assert.equal(await setup().create(ref, 'a', 'title'), 7);
  assert.match(session.events[3] ?? '', /FROM check_templates/);
  committed();
});
test('duplicate build rolls back', async () => {
  await assert.rejects(
    setup('qa', { missing: 'INSERT INTO candidates' }).create(ref, 'x', 'y'),
    /duplicate/,
  );
  rolledBack();
});
test('viewer cannot create', async () => {
  await assert.rejects(setup('viewer').create(ref, 'x', 'y'), /forbidden/);
  rolledBack();
});
test('missing membership hides candidate', async () => {
  await assert.rejects(setup('qa', { missing: 'FROM memberships' }).read(ref), /hidden/);
  rolledBack();
});
test('foreign candidate hidden before scope', async () => {
  await assert.rejects(setup('qa', { missing: 'FROM candidates' }).read(ref), /hidden/);
  assert.equal(
    session.events.some((e) => e.includes('memberships')),
    false,
  );
});
test('viewer reads eligible candidate', async () =>
  assert.equal((await setup('viewer').read(ref)).status, 'readyForReview'));
test('read active approval', async () =>
  assert.equal((await setup('viewer', { active: true }).read(ref)).status, 'approved'));
test('history scoped and ordered', async () => {
  await setup('viewer').history(ref);
  assert.match(session.events[3] ?? '', /ORDER BY occurred_at,id/);
  assert.deepEqual(session.params[3], [1, 7]);
});
test('skip unchanged evidence', async () => {
  assert.equal(await setup().record(ref, 'unit', 'pending'), false);
  assert.equal(
    session.events.some((e) => e.includes('UPDATE approvals')),
    false,
  );
});
test('record invalidates before increment', async () => {
  assert.equal(await setup().record(ref, 'unit', 'passed'), true);
  assert.match(session.events[5] ?? '', /UPDATE approvals/);
  assert.match(session.events[6] ?? '', /UPDATE candidates/);
  committed();
});
test('unknown check hidden', async () =>
  assert.rejects(setup('qa', { missing: 'SELECT result' }).record(ref, 'x', 'passed'), /hidden/));
test('report defect', async () => {
  assert.equal(await setup().report(ref, issue), 7);
  committed();
});
test('viewer cannot report', async () =>
  assert.rejects(setup('viewer').report(ref, issue), /forbidden/));
test('claim binds developer', async () => {
  await setup('developer').change(ref, 4, { kind: 'claim' });
  assert.deepEqual(session.params[4], [1, 7, 4, 'inProgress', '8', null]);
  committed();
});
test('verify open defect conflicts', async () =>
  assert.rejects(setup().change(ref, 4, { kind: 'verify' }), /conflict/));
test('foreign defect hidden', async () =>
  assert.rejects(
    setup('qa', { missing: 'FROM defects' }).change(ref, 4, { kind: 'verify' }),
    /hidden/,
  ));
test('approve with both counters', async () => {
  await setup('reviewer').decide(ref, approve, current);
  committed();
});
test('revoke trims reason', async () => {
  await setup('reviewer', { active: true }).decide(
    ref,
    { kind: 'revoke', reason: ' hold ' },
    current,
  );
  assert.deepEqual(session.params[6], [1, 7, 8, 'hold']);
  committed();
});
test('deny missing validator', async () =>
  assert.rejects(setup('reviewer').decide(ref, approve, null), /required/));
test('deny stale revision', async () =>
  assert.rejects(setup('reviewer').decide(ref, approve, { ...current, revision: 1 }), /stale/));
test('deny stale decision', async () =>
  assert.rejects(setup('reviewer').decide(ref, approve, { ...current, version: 2 }), /stale/));
test('deny blocked decision', async () =>
  assert.rejects(setup('reviewer', { blocked: true }).decide(ref, approve, current), /conflict/));
test('audit failure rolls back', async () => {
  await assert.rejects(
    setup('qa', { fail: 'INSERT INTO audit_events' }).report(ref, issue),
    /injected/,
  );
  rolledBack();
});
test('discard failed rollback', async () => {
  await assert.rejects(
    setup('qa', { fail: 'INSERT INTO audit_events', broken: true }).report(ref, issue),
    (failure: unknown) => {
      assert.ok(failure instanceof AggregateError);
      assert.deepEqual(failure.errors, [new Error('injected'), new Error('broken')]);
      assert.equal(failure.cause, failure.errors[1]);
      return true;
    },
  );
  assert.equal(session.events.at(-1), 'discard');
});
