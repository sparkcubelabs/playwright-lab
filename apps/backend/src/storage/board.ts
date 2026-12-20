import { Pool, type PoolClient } from 'pg';
import { access, type Action, type Role, type Scope } from '../release/access.js';
import { review, type Decision } from '../release/decision.js';
import { transition, type Change, type Defect } from '../release/defects.js';
import { readiness, type Check } from '../release/readiness.js';

type Actor = { project: number; actor: number };
type Target = Actor & { candidate: number };
type Version = { revision: number; version: number };
type Candidate = Version & { id: number; build: string; title: string };
type Report = { title: string; severity: string; blocking: boolean };
type Detail = Defect & { id: number; title: string; severity: string };

export class BoardError extends Error {}

function required<T>(row: T | undefined): T {
  if (!row) throw new BoardError('hidden');
  return row;
}

async function member(db: PoolClient, ref: Actor) {
  const result = await db.query<{ role: Role }>(
    'SELECT role FROM memberships WHERE project_id=$1 AND user_id=$2',
    [ref.project, ref.actor],
  );
  const { role } = required(result.rows[0]);
  const actorId = String(ref.actor);
  const projectId = String(ref.project);
  return { actorId, projectId, memberships: [{ userId: actorId, projectId, role }] };
}

function allow(scope: Scope, action: Action) {
  const grant = access(scope, scope.projectId, action);
  if (grant !== 'allowed') throw new BoardError(grant);
}

async function audit(db: PoolClient, ref: Target, action: Action) {
  await db.query(
    `INSERT INTO audit_events(project_id,candidate_id,actor_id,revision,decision_version,action,occurred_at)
     SELECT project_id,id,$3,evidence_revision,decision_version,$4,clock_timestamp()
     FROM candidates WHERE project_id=$1 AND id=$2`,
    [ref.project, ref.candidate, ref.actor, action],
  );
}

async function changed(db: PoolClient, ref: Target, action: Action) {
  const args = [ref.project, ref.candidate];
  await db.query(
    `UPDATE approvals SET closure='invalidated', closed_at=clock_timestamp()
     WHERE project_id=$1 AND candidate_id=$2 AND closed_at IS NULL`,
    args,
  );
  await db.query(
    `UPDATE candidates SET evidence_revision=evidence_revision+1
     WHERE project_id=$1 AND id=$2`,
    args,
  );
  await audit(db, ref, action);
}

const defectColumns = `id, project_id::text AS "projectId", title, severity,
  state, claimant::text AS claimant, fix, blocking`;

async function snapshot(db: PoolClient, ref: Target, counters: Candidate) {
  const args = [ref.project, ref.candidate];
  const checks = await db.query<Check>(
    `SELECT check_key AS key, mandatory, result FROM candidate_checks
     WHERE project_id=$1 AND candidate_id=$2 ORDER BY check_key`,
    args,
  );
  const defects = await db.query<Detail>(
    `SELECT ${defectColumns} FROM defects WHERE project_id=$1 AND candidate_id=$2 ORDER BY id`,
    args,
  );
  const active = await db.query<{ revision: number }>(
    `SELECT revision FROM approvals WHERE project_id=$1 AND candidate_id=$2 AND closed_at IS NULL`,
    args,
  );
  return {
    ...counters,
    projectId: String(ref.project),
    checks: checks.rows,
    defects: defects.rows,
    approvedRevision: active.rows[0]?.revision ?? null,
  };
}

export function openBoard(socket: string, database: string, onIdleError: () => void) {
  if (!socket.startsWith('/') || !/^lab_[a-z][a-z0-9_]{0,58}$/.test(database)) {
    throw new BoardError('configuration');
  }
  const pool = new Pool({
    host: socket,
    database,
    user: 'lab_app',
    port: 5432,
    ssl: false,
    max: 4,
    application_name: 'release-board',
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 5000,
  });
  pool.on('error', onIdleError);

  async function transaction<T>(work: (db: PoolClient) => Promise<T>) {
    const db = await pool.connect();
    let discard = false;
    try {
      await db.query('BEGIN');
      const value = await work(db);
      await db.query('COMMIT');
      return value;
    } catch (error) {
      try {
        await db.query('ROLLBACK');
      } catch (rollback) {
        discard = true;
        throw new AggregateError([error, rollback], 'Rollback failed', { cause: rollback });
      }
      throw error;
    } finally {
      db.release(discard);
    }
  }

  function locked<T>(
    ref: Target,
    work: (db: PoolClient, scope: Scope, counters: Candidate) => Promise<T>,
  ) {
    return transaction(async (db) => {
      const parent = await db.query<Candidate>(
        `SELECT evidence_revision AS revision, decision_version AS version,id,build,title FROM candidates
         WHERE project_id=$1 AND id=$2 FOR UPDATE`,
        [ref.project, ref.candidate],
      );
      const counters = required(parent.rows[0]);
      const scope = await member(db, ref);
      return work(db, scope, counters);
    });
  }

  return {
    close: () => pool.end(),
    create(ref: Actor, build: string, title: string) {
      return transaction(async (db) => {
        allow(await member(db, ref), 'createCandidate');
        const result = await db.query<{ id: number }>(
          `INSERT INTO candidates(project_id,build,title,created_by) VALUES($1,$2,$3,$4)
           ON CONFLICT(project_id,build) DO NOTHING RETURNING id`,
          [ref.project, build, title, ref.actor],
        );
        const candidate = result.rows[0]?.id;
        if (!candidate) throw new BoardError('duplicate');
        await db.query(
          `INSERT INTO candidate_checks(project_id,candidate_id,check_key,mandatory)
           SELECT project_id,$2,check_key,mandatory FROM check_templates WHERE project_id=$1`,
          [ref.project, candidate],
        );
        await audit(db, { ...ref, candidate }, 'createCandidate');
        return candidate;
      });
    },
    read(ref: Target) {
      return locked(ref, async (db, scope, counters) => {
        allow(scope, 'read');
        const evidence = await snapshot(db, ref, counters);
        return { ...evidence, ...readiness(evidence) };
      });
    },
    history(ref: Target) {
      return locked(ref, async (db, scope) => {
        allow(scope, 'read');
        const result = await db.query<{
          action: string;
          actor_id: number;
          revision: number;
          decision_version: number;
          id: string;
          occurred_at: Date;
        }>(
          `SELECT id,actor_id,revision,decision_version,action,occurred_at FROM audit_events
           WHERE project_id=$1 AND candidate_id=$2 ORDER BY occurred_at,id`,
          [ref.project, ref.candidate],
        );
        return result.rows;
      });
    },
    record(ref: Target, key: string, result: Check['result']) {
      return locked(ref, async (db, scope) => {
        const args = [ref.project, ref.candidate, key];
        const current = await db.query<Pick<Check, 'result'>>(
          'SELECT result FROM candidate_checks WHERE project_id=$1 AND candidate_id=$2 AND check_key=$3',
          args,
        );
        const previous = required(current.rows[0]);
        allow(scope, 'recordCheck');
        if (previous.result === result) return false;
        await db.query(
          'UPDATE candidate_checks SET result=$4 WHERE project_id=$1 AND candidate_id=$2 AND check_key=$3',
          [...args, result],
        );
        await changed(db, ref, 'recordCheck');
        return true;
      });
    },
    report(ref: Target, input: Report) {
      return locked(ref, async (db, scope) => {
        allow(scope, 'report');
        const result = await db.query<{ id: number }>(
          `INSERT INTO defects(project_id,candidate_id,title,severity,blocking)
           VALUES($1,$2,$3,$4,$5) RETURNING id`,
          [ref.project, ref.candidate, input.title, input.severity, input.blocking],
        );
        await changed(db, ref, 'report');
        return required(result.rows[0]).id;
      });
    },
    change(ref: Target, id: number, action: Change) {
      return locked(ref, async (db, scope) => {
        const args = [ref.project, ref.candidate, id];
        const result = await db.query<Defect>(
          `SELECT ${defectColumns} FROM defects WHERE project_id=$1 AND candidate_id=$2 AND id=$3`,
          args,
        );
        const next = transition(scope, required(result.rows[0]), action);
        if (!next.ok) throw new BoardError(next.reason);
        const { state, claimant, fix } = next.defect;
        await db.query(
          `UPDATE defects SET state=$4,claimant=$5,fix=$6
           WHERE project_id=$1 AND candidate_id=$2 AND id=$3`,
          [...args, state, claimant, fix],
        );
        await changed(db, ref, action.kind);
      });
    },
    decide(ref: Target, decision: Decision, expected: Version | null) {
      return locked(ref, async (db, scope, counters) => {
        const evidence = await snapshot(db, ref, counters);
        const condition =
          expected === null
            ? 'missing'
            : expected.revision === counters.revision && expected.version === counters.version
              ? 'current'
              : 'stale';
        const grant = review(scope, evidence, decision, condition);
        if (grant !== 'allowed') throw new BoardError(grant);
        const args = [ref.project, ref.candidate, ref.actor];
        if (decision.kind === 'approve') {
          await db.query(
            `INSERT INTO approvals(project_id,candidate_id,approved_by,revision,approved_at)
             VALUES($1,$2,$3,$4,clock_timestamp())`,
            [...args, counters.revision],
          );
        } else {
          await db.query(
            `UPDATE approvals SET closure='revoked',closed_at=clock_timestamp(),revoked_by=$3,reason=$4
             WHERE project_id=$1 AND candidate_id=$2 AND closed_at IS NULL`,
            [...args, decision.reason.trim()],
          );
        }
        await db.query(
          'UPDATE candidates SET decision_version=decision_version+1 WHERE project_id=$1 AND id=$2',
          [ref.project, ref.candidate],
        );
        await audit(db, ref, decision.kind);
      });
    },
  };
}
