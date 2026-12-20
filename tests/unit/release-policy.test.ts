import assert from 'node:assert/strict';
import { it } from 'vitest';
import { access } from '../../apps/backend/src/release/access.js';
import type { Action, Role, Scope } from '../../apps/backend/src/release/access.js';
import { review } from '../../apps/backend/src/release/decision.js';
import {
  report,
  transition,
  type Change,
  type Defect,
  type DefectState,
} from '../../apps/backend/src/release/defects.js';
import { freshChecks, readiness, type Evidence } from '../../apps/backend/src/release/readiness.js';

function scope(role: Role, actorId = 'alex'): Scope {
  return {
    actorId,
    projectId: 'lab',
    memberships: [
      { userId: 'other', projectId: 'lab', role: 'reviewer' },
      { userId: actorId, projectId: 'remote', role: 'qa' },
      { userId: actorId, projectId: 'lab', role },
    ],
  };
}

const roles = ['viewer', 'developer', 'qa', 'reviewer'] as const;
const grants: Record<Action, readonly Role[]> = {
  read: roles,
  createCandidate: ['qa'],
  report: ['qa'],
  recordCheck: ['qa'],
  verify: ['qa'],
  reject: ['qa'],
  reopen: ['qa'],
  claim: ['developer'],
  submit: ['developer'],
  approve: ['reviewer'],
  revoke: ['reviewer'],
};

for (const role of roles) {
  for (const action of Object.keys(grants) as Action[]) {
    it(`TC-UNIT-NFR102-01 ${role} / ${action}`, () => {
      const expected = grants[action].includes(role) ? 'allowed' : 'forbidden';
      assert.equal(access(scope(role), 'lab', action), expected);
      assert.equal(access(scope(role), 'remote', action), 'hidden');
    });
  }
}

it('does not borrow another user or project membership', () => {
  const guest = { ...scope('qa'), actorId: 'guest' };
  assert.equal(access(guest, 'lab', 'read'), 'hidden');
  assert.equal(access({ ...guest, memberships: [] }, 'lab', 'claim'), 'hidden');
  const viewer = scope('viewer');
  assert.equal(access({ ...viewer, projectId: 'remote' }, 'remote', 'report'), 'allowed');
});

it('denies unknown roles and actions including inherited property names', () => {
  assert.equal(access(scope('constructor' as Role), 'lab', 'read'), 'forbidden');
  assert.equal(access(scope('qa'), 'lab', 'delete' as Action), 'forbidden');
});

const qa = scope('qa');
const developer = scope('developer');
const reviewer = scope('reviewer');
const open: Defect = {
  state: 'open',
  claimant: null,
  fix: null,
  projectId: 'lab',
  blocking: true,
};

it('creates an unclaimed defect only for project QA', () => {
  assert.deepEqual(report(qa, 'lab', true), { ok: true, defect: open });
  assert.deepEqual(report(qa, 'remote', true), { ok: false, reason: 'hidden' });
  assert.deepEqual(report(developer, 'lab', false), { ok: false, reason: 'forbidden' });
});

const states = ['open', 'inProgress', 'readyForQa', 'verified'] as const;
const actions: Change[] = [
  { kind: 'claim' },
  { kind: 'submit', reference: 'fix-7' },
  { kind: 'verify' },
  { kind: 'reject' },
  { kind: 'reopen' },
];
const edges: Record<DefectState, Partial<Record<Change['kind'], DefectState>>> = {
  open: { claim: 'inProgress' },
  inProgress: { submit: 'readyForQa' },
  readyForQa: { verify: 'verified', reject: 'open' },
  verified: { reopen: 'open' },
};

for (const state of states) {
  for (const action of actions) {
    it(`TC-UNIT-FR104-02 ${state} / ${action.kind}`, () => {
      const claimant = state === 'open' ? null : 'alex';
      const fix = state === 'readyForQa' || state === 'verified' ? 'fix-7' : null;
      const before = Object.freeze({ ...open, state, claimant, fix });
      const actor = action.kind === 'claim' || action.kind === 'submit' ? developer : qa;
      const result = transition(actor, before, action);
      const next = edges[state][action.kind];
      if (!next) {
        assert.deepEqual(result, { ok: false, reason: 'conflict' });
        return;
      }
      assert.ok(result.ok);
      assert.equal(result.defect.state, next);
      assert.equal(result.defect.claimant, next === 'open' ? null : 'alex');
      assert.equal(result.defect.blocking, true);
      if (next === 'readyForQa' || next === 'verified') assert.equal(result.defect.fix, 'fix-7');
    });
  }
}

it('TC-UNIT-FR104-02 rejects a different developer submitting a fix', () => {
  const claimed = { ...open, state: 'inProgress', claimant: 'other' } as const;
  const change = { kind: 'submit', reference: 'fix-7' } as const;
  assert.deepEqual(transition(developer, claimed, change), { ok: false, reason: 'forbidden' });
});

it('rejects a blank reference before evaluating the workflow', () => {
  const result = transition(developer, open, { kind: 'submit', reference: '  ' });
  assert.deepEqual(result, { ok: false, reason: 'invalidReference' });
});

it('hides foreign defects and checks role before state', () => {
  const claim = { kind: 'claim' } as const;
  const foreign = { ...open, projectId: 'remote' };
  assert.deepEqual(transition(qa, foreign, claim), { ok: false, reason: 'hidden' });
  assert.deepEqual(transition(qa, open, claim), { ok: false, reason: 'forbidden' });
});

const passed = { key: 'smoke', mandatory: true, result: 'passed' } as const;
const pending = { ...passed, key: 'api', result: 'pending' } as const;
const failed = { ...passed, key: 'ui', result: 'failed' } as const;
const ready = {
  projectId: 'lab',
  checks: [passed],
  defects: [],
  revision: 3,
  approvedRevision: null,
} as const;
const approved = { ...ready, approvedRevision: 3 };

it('copies a fresh template without carrying previous evidence', () => {
  const template = [{ ...passed, evidence: 'previous-build' }];
  const first = freshChecks(template);
  const second = freshChecks(template);
  assert.deepEqual(first, [{ ...passed, result: 'pending' }]);
  assert.notEqual(first[0], second[0]);
  assert.equal(template[0]?.result, 'passed');
});

function evaluate(input: Partial<Evidence>) {
  return readiness({ ...ready, ...input });
}

for (const checks of [[], [{ ...failed, mandatory: false }]]) {
  it(`TC-UNIT-FR105-01 no mandatory checks, ${checks.length} optional`, () => {
    assert.deepEqual(evaluate({ checks }), {
      status: 'blocked',
      empty: true,
      outstanding: [],
      blockers: 0,
    });
  });
}

for (const check of [pending, failed]) {
  it(`TC-UNIT-FR105-01 mandatory ${check.result}`, () => {
    assert.equal(evaluate({ checks: [passed, check] }).status, 'blocked');
    const optional = { ...check, mandatory: false };
    assert.equal(evaluate({ checks: [passed, optional] }).status, 'readyForReview');
  });
}

for (const state of states) {
  for (const blocking of [true, false]) {
    it(`TC-UNIT-FR105-01 ${state} blocking=${blocking}`, () => {
      const defect = { state, blocking, severity: blocking ? 'low' : 'high' };
      const result = evaluate({ defects: [defect] });
      const stops = blocking && state !== 'verified';
      assert.equal(result.status, stops ? 'blocked' : 'readyForReview');
      assert.equal(result.blockers, stops ? 1 : 0);
    });
  }
}

it('TC-UNIT-FR105-01 returns every outstanding check and counts filtered-out blockers', () => {
  const defects = [open, { ...open, state: 'readyForQa' as const }];
  assert.equal(defects.filter((item) => !item.blocking).length, 0);
  assert.deepEqual(evaluate({ checks: [passed, failed, pending], defects }), {
    status: 'blocked',
    empty: false,
    outstanding: [
      { key: 'ui', result: 'failed' },
      { key: 'api', result: 'pending' },
    ],
    blockers: 2,
  });
});

it('invalidates an older approval even if changed evidence remains eligible', () => {
  assert.equal(readiness(approved).status, 'approved');
  assert.equal(evaluate({ ...approved, revision: 4 }).status, 'readyForReview');
  assert.equal(evaluate({ ...approved, defects: [open] }).status, 'blocked');
});

const approve = { kind: 'approve' } as const;
const revoke = { kind: 'revoke', reason: 'Recheck' } as const;

it('requires a current precondition before considering blockers', () => {
  const blocked = { ...ready, defects: [open] };
  assert.equal(review(reviewer, blocked, approve, 'missing'), 'required');
  assert.equal(review(reviewer, blocked, approve, 'stale'), 'stale');
  assert.equal(review(reviewer, blocked, approve, 'current'), 'conflict');
});

it('permits a current approval only once', () => {
  assert.equal(review(reviewer, ready, approve, 'current'), 'allowed');
  assert.equal(review(reviewer, approved, approve, 'current'), 'conflict');
});

it('allows a second project reviewer to revoke with a reason', () => {
  const second = scope('reviewer', 'second');
  assert.equal(review(second, approved, revoke, 'current'), 'allowed');
  assert.equal(review(second, ready, revoke, 'current'), 'conflict');
  assert.equal(review(second, approved, { ...revoke, reason: ' ' }, 'stale'), 'invalidReason');
});

it('enforces access before decision checks', () => {
  assert.equal(review(qa, ready, approve, 'missing'), 'forbidden');
  const foreign = { ...approved, projectId: 'remote' };
  assert.equal(review(reviewer, foreign, revoke, 'current'), 'hidden');
});

it('restores a blocker on reopening and lets another developer claim it', () => {
  const verified = { ...open, state: 'verified', claimant: 'alex', fix: 'fix-7' } as const;
  const reopened = transition(qa, verified, { kind: 'reopen' });
  assert.ok(reopened.ok);
  assert.equal(evaluate({ defects: [verified] }).status, 'readyForReview');
  assert.equal(evaluate({ defects: [reopened.defect] }).status, 'blocked');
  const claimed = transition(scope('developer', 'sam'), reopened.defect, { kind: 'claim' });
  assert.ok(claimed.ok);
  assert.equal(claimed.defect.claimant, 'sam');
  const submit = { kind: 'submit', reference: 'fix-8' } as const;
  assert.deepEqual(transition(developer, claimed.defect, submit), {
    ok: false,
    reason: 'forbidden',
  });
});
