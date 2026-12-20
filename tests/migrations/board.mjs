import assert from 'node:assert/strict';

// Only the recovery harness supplies this disposable cluster and its fixture owner.
export async function exerciseBoard({ client, board, test }) {
  const sql = (text, args) => client.query(text, args);
  await sql(`
    GRANT SELECT ON memberships,check_templates TO lab_app;
    GRANT SELECT, INSERT, UPDATE ON candidates,candidate_checks,defects,approvals TO lab_app;
    GRANT SELECT, INSERT ON audit_events TO lab_app;
    GRANT USAGE ON SEQUENCE candidates_id_seq,defects_id_seq,approvals_id_seq,audit_events_id_seq TO lab_app;
    INSERT INTO check_templates VALUES (1,'unit',true);
  `);
  const qa = { actor: 1, project: 1 };
  let candidate;
  await test('create', async () => {
    candidate = await board.create(qa, 'c3', "O'Brien — Qualität");
    assert.ok(candidate > 0);
  });
  const ref = { ...qa, candidate };
  const dev = { ...ref, actor: 2 };
  const reviewer = { ...ref, actor: 3 };
  const read = () => board.read(ref);
  const approve = (expected) => board.decide(reviewer, { kind: 'approve' }, expected);
  await test('copy', async () => {
    const view = await read();
    assert.equal(view.status, 'blocked');
    assert.equal(view.title, "O'Brien — Qualität");
    assert.deepEqual(view.checks, [{ key: 'unit', mandatory: true, result: 'pending' }]);
  });
  await test('duplicate', () => assert.rejects(board.create(qa, 'c3', 'again'), /duplicate/));
  await test('foreign-member', () => assert.rejects(board.read({ ...ref, actor: 5 }), /hidden/));
  await test('foreign-parent', () => assert.rejects(board.read({ ...ref, project: 2 }), /hidden/));
  await test('foreign-child', () =>
    assert.rejects(board.change(ref, 1, { kind: 'reopen' }), /hidden/));
  await test('role', () => assert.rejects(board.record(dev, 'unit', 'passed'), /forbidden/));
  await test('blocked', async () => assert.rejects(approve(await read()), /conflict/));
  await test('atomic', async () => {
    await sql('REVOKE INSERT ON audit_events FROM lab_app');
    try {
      await assert.rejects(board.record(ref, 'unit', 'passed'), { code: '42501' });
    } finally {
      await sql('GRANT INSERT ON audit_events TO lab_app');
    }
    const view = await read();
    assert.equal(view.revision, 0);
    assert.equal(view.checks[0].result, 'pending');
    assert.equal((await board.history(ref)).length, 1);
  });
  await test('ready', async () => {
    assert.equal(await board.record(ref, 'unit', 'passed'), true);
    assert.equal((await read()).status, 'readyForReview');
  });
  await test('missing', () => assert.rejects(approve(null), /required/));
  await test('decision', async () => {
    const view = await read();
    await approve(view);
    await assert.rejects(approve(view), /stale/);
    assert.equal((await read()).status, 'approved');
  });
  await test('no-op', async () => {
    const before = await read();
    assert.equal(await board.record(ref, 'unit', 'passed'), false);
    assert.deepEqual(await read(), before);
    assert.equal((await board.history(ref)).length, 3);
  });
  await test('other-reviewer', async () => {
    await board.decide({ ...ref, actor: 4 }, { kind: 'revoke', reason: ' hold ' }, await read());
    assert.equal((await read()).version, 2);
    await approve(await read());
  });
  let id;
  await test('invalidate', async () => {
    id = await board.report(ref, { title: 'flaky', severity: 'low', blocking: true });
    const view = await read();
    assert.equal(view.approvedRevision, null);
    assert.equal(view.blockers, 1);
  });
  async function resolve() {
    await board.change(dev, id, { kind: 'claim' });
    await board.change(dev, id, { kind: 'submit', reference: 'fix-123' });
    await board.change(ref, id, { kind: 'verify' });
    assert.equal((await read()).status, 'readyForReview');
  }
  await test('resolve', resolve);

  // Observe actual waiters behind the held row lock before admitting the next writer.
  async function waitFor(count) {
    const end = Date.now() + 3000;
    while (Date.now() < end) {
      const result = await sql(`SELECT count(DISTINCT l.pid)::int AS n
        FROM pg_locks l JOIN pg_stat_activity a ON a.pid=l.pid
        WHERE NOT l.granted AND a.usename='lab_app' AND a.datname=current_database()`);
      if (result.rows[0].n === count) return;
      await sql('SELECT pg_stat_clear_snapshot()');
    }
    throw new Error('Lock queue deadline');
  }
  async function race(approvalFirst) {
    const before = await read();
    const actions = [() => approve(before), () => board.change(ref, id, { kind: 'reopen' })];
    if (!approvalFirst) actions.reverse();
    const tasks = [];
    await sql('BEGIN');
    try {
      await sql('SELECT id FROM candidates WHERE project_id=1 AND id=$1 FOR UPDATE', [candidate]);
      for (const action of actions) {
        tasks.push(
          action().then(
            () => 'ok',
            (error) => error.message,
          ),
        );
        await waitFor(tasks.length);
      }
    } finally {
      await sql('ROLLBACK');
      await Promise.all(tasks);
    }
    const outcomes = await Promise.all(tasks);
    assert.deepEqual(outcomes, approvalFirst ? ['ok', 'ok'] : ['ok', 'stale']);
    const after = await read();
    assert.equal(after.status, 'blocked');
    assert.equal(after.approvedRevision, null);
    assert.equal(after.version, before.version + Number(approvalFirst));
    assert.equal(after.revision, before.revision + 1);
    assert.equal(after.defects[0].claimant, null);
  }
  await test('approval-first', () => race(true));
  await test('reopen-first', async () => {
    await resolve();
    await race(false);
  });
  await test('audit', async () => {
    const events = await board.history(ref);
    assert.deepEqual(
      events.map((e) => e.action),
      [
        'createCandidate',
        'recordCheck',
        'approve',
        'revoke',
        'approve',
        'report',
        'claim',
        'submit',
        'verify',
        'approve',
        'reopen',
        'claim',
        'submit',
        'verify',
        'reopen',
      ],
    );
    assert.equal(events.at(-1).revision, (await read()).revision);
    assert.equal(events.at(-1).decision_version, (await read()).version);
  });
}
