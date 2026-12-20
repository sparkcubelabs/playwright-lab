// Called only by the disposable PostgreSQL harness after cluster identity checks.
import assert from 'node:assert/strict';

export async function exercise({ query, migrate, test, restored }) {
  const expectError = (sql, code) => assert.rejects(query(sql), { code });
  async function scalar(sql, expected) {
    const { rows } = await query(sql);
    assert.deepEqual(rows, [{ value: expected }]);
  }
  async function history() {
    await scalar('SELECT count(*)::int AS value FROM lab_history', 2);
    await scalar('SELECT count(*)::int AS value FROM audit_events', 2);
    await scalar('SELECT count(*)::int AS value FROM approvals WHERE closed_at IS NULL', 1);
    await scalar("SELECT result AS value FROM candidate_checks WHERE candidate_id=2", 'pending');
  }
  if (restored) {
    await test('restored-ledger', history);
    await test('restored-repeat', async () => assert.equal((await migrate('up')).length, 0));
    await test('restored-audit', () => expectError('DELETE FROM audit_events', '55000'));
    await test('restored-revision', () =>
      expectError('UPDATE candidates SET evidence_revision=2 WHERE id=1', '23503'));
    await test('restored-write', async () => {
      await query('BEGIN');
      try {
        await query("UPDATE candidate_checks SET result='failed' WHERE candidate_id=2");
        await scalar('SELECT result AS value FROM candidate_checks WHERE candidate_id=2', 'failed');
      } finally {
        await query('ROLLBACK');
      }
      await history();
    });
    return;
  }

  await test('fresh', async () => assert.equal((await migrate('up')).length, 2));
  await test('empty-down', async () => {
    for (let i = 0; i < 2; i++) assert.equal((await migrate('down', 1)).length, 1);
    await scalar("SELECT to_regclass('public.users')::text AS value", null);
  });
  await test('first-step', async () => assert.equal((await migrate('up', 1)).length, 1));
  await test('seed', async () => {
    await query(`
      INSERT INTO users(login) VALUES ('qa'),('dev'),('review'),('second'),('outsider');
      INSERT INTO projects(name) VALUES ('Alpha'),('Beta');
      INSERT INTO memberships VALUES (1,1,'qa'),(1,2,'developer'),(1,3,'reviewer'),
        (1,4,'reviewer'),(2,1,'viewer'),(2,5,'qa');
      INSERT INTO check_templates VALUES (1,'unit',true);
      INSERT INTO candidates(project_id,build,title,created_by)
        VALUES (1,'v1','Qualität',1),(1,'v2','Next',1),(2,'v1','Beta',5);
      INSERT INTO candidate_checks(project_id,candidate_id,check_key,mandatory)
        SELECT c.project_id,c.id,t.check_key,t.mandatory FROM candidates c
        JOIN check_templates t USING(project_id);
      UPDATE candidate_checks SET result='passed' WHERE candidate_id=1;
      DELETE FROM check_templates WHERE project_id=1;
    `);
  });
  await test('guard-projects', () => assert.rejects(migrate('down', 1), { code: 'P0001' }));
  await test('upgrade', async () => assert.equal((await migrate('up')).length, 1));
  await test('snapshot', async () => {
    await scalar('SELECT title AS value FROM candidates WHERE id=1', 'Qualität');
    await scalar('SELECT result AS value FROM candidate_checks WHERE candidate_id=1', 'passed');
    await scalar('SELECT result AS value FROM candidate_checks WHERE candidate_id=2', 'pending');
  });
  await test('repeat', async () => assert.equal((await migrate('up')).length, 0));
  await test('claim', async () => {
    await query(`INSERT INTO defects(project_id,candidate_id,title,severity,blocking)
      VALUES (1,1,'Retry','low',true)`);
    await scalar('SELECT state AS value FROM defects WHERE id=1', 'open');
    await query("UPDATE defects SET state='inProgress', claimant=2 WHERE id=1");
  });
  await test('submit-verify-reopen', async () => {
    await query(`UPDATE defects SET state='readyForQa',fix='fix-1';
      UPDATE defects SET state='verified';
      UPDATE defects SET state='open',claimant=NULL`);
    await scalar('SELECT fix AS value FROM defects WHERE id=1', 'fix-1');
  });
  const approve = 'INSERT INTO approvals(project_id,candidate_id,revision,approved_by) VALUES ';
  await test('approve', async () => {
    await query("UPDATE defects SET state='inProgress',claimant=2");
    await query("UPDATE defects SET state='readyForQa',fix='fix-2'");
    await query("UPDATE defects SET state='verified'");
    await query(approve + '(1,1,0,3)');
  });
  const revoke = "UPDATE approvals SET closure='revoked',closed_at=now(),revoked_by=4,reason=";
  const cases = [
    ['duplicate-login','23505',"INSERT INTO users(login) VALUES ('qa')"],
    ['blank-login','23514',"INSERT INTO users(login) VALUES ('   ')"],
    ['duplicate-role','23505',"INSERT INTO memberships VALUES (1,1,'viewer')"],
    ['unknown-role','23514',"INSERT INTO memberships VALUES (1,5,'admin')"],
    ['duplicate-build','23505',"UPDATE candidates SET build='v1' WHERE id=2"],
    ['foreign-creator','23503','UPDATE candidates SET created_by=5 WHERE id=1'],
    ['non-qa','23503','UPDATE candidates SET created_by=2 WHERE id=1'],
    ['negative-revision','23514','UPDATE candidates SET evidence_revision=-1 WHERE id=2'],
    ['negative-version','23514','UPDATE candidates SET decision_version=-1 WHERE id=2'],
    ['foreign-check','23503',"INSERT INTO candidate_checks VALUES (2,1,'unit',true,'pending')"],
    ['duplicate-check','23505',"INSERT INTO candidate_checks VALUES (1,1,'unit',true,'passed')"],
    ['bad-result','23514',"UPDATE candidate_checks SET result='unknown'"],
    ['foreign-defect','23503','UPDATE defects SET candidate_id=3'],
    ['non-developer','23503','UPDATE defects SET claimant=1'],
    ['claim-required','23514','UPDATE defects SET claimant=NULL'],
    ['open-claim','23514',"UPDATE defects SET state='open'"],
    ['invalid-state','23514',"UPDATE defects SET state='closed'"],
    ['missing-fix','23514','UPDATE defects SET fix=NULL'],
    ['blank-fix','23514',"UPDATE defects SET fix='  '"],
    ['blocking-required','23502','UPDATE defects SET blocking=NULL'],
    ['duplicate-approval','23505',approve + '(1,1,0,4)'],
    ['wrong-revision','23503',approve + '(1,2,1,4)'],
    ['wrong-reviewer','23503',approve + '(1,2,0,1)'],
    ['foreign-approval','23503',approve + '(1,3,0,3)'],
    ['active-revision','23503','UPDATE candidates SET evidence_revision=1 WHERE id=1'],
    ['blank-reason','23514',revoke + "' '"],
    ['missing-reason','23514',revoke + 'NULL'],
    ['wrong-revoker','23503',revoke.replace('revoked_by=4','revoked_by=1') + "'hold'"],
  ];
  for (const [name, code, sql] of cases) await test(name, () => expectError(sql, code));

  await test('revoke-other', async () => {
    await query(revoke + "'hold'");
    await query(approve + '(1,1,0,3)');
  });
  await test('invalidate', async () => {
    await query(`UPDATE approvals SET closure='invalidated',closed_at=now() WHERE closed_at IS NULL;
      UPDATE candidates SET evidence_revision=1,decision_version=4 WHERE id=1`);
    await query(approve + '(1,1,1,4)');
    await scalar('SELECT count(*)::int AS value FROM approvals WHERE closed_at IS NOT NULL',2);
  });
  const audit = 'INSERT INTO audit_events(project_id,candidate_id,actor_id,revision,decision_version,action) VALUES ';
  await test('audit-order', async () => {
    await query(audit + "(1,1,1,1,3,'change'),(1,1,4,1,4,'approve')");
    await scalar("SELECT string_agg(action,',' ORDER BY occurred_at,id) AS value FROM audit_events", 'change,approve');
  });
  await test('foreign-actor', () => expectError(audit + "(1,1,5,1,4,'other')", '23503'));
  await test('foreign-history', () => expectError(audit + "(1,3,1,1,4,'other')", '23503'));
  await test('audit-update', () => expectError("UPDATE audit_events SET action='rewrite'", '55000'));
  await test('audit-delete', () => expectError('DELETE FROM audit_events', '55000'));
  await test('audit-truncate', () => expectError('TRUNCATE audit_events', '55000'));
  await test('guard-evidence', () => assert.rejects(migrate('down', 1), { code: 'P0001' }));
  await test('history', history);
}
