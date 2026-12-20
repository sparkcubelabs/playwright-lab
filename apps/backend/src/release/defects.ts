import { access, type Scope } from './access.js';

export type DefectState = 'open' | 'inProgress' | 'readyForQa' | 'verified';
export interface Defect {
  readonly projectId: string;
  readonly state: DefectState;
  readonly claimant: string | null;
  readonly fix: string | null;
  readonly blocking: boolean;
}

export type Change =
  { kind: 'claim' | 'verify' | 'reject' | 'reopen' } | { kind: 'submit'; reference: string };

type Result =
  | { ok: true; defect: Defect }
  | { ok: false; reason: 'hidden' | 'forbidden' | 'invalidReference' | 'conflict' };

export function report(scope: Scope, projectId: string, blocking: boolean): Result {
  const grant = access(scope, projectId, 'report');
  if (grant !== 'allowed') return { ok: false, reason: grant };
  return { ok: true, defect: { projectId, blocking, state: 'open', claimant: null, fix: null } };
}

const source: Record<Change['kind'], DefectState> = {
  claim: 'open',
  submit: 'inProgress',
  verify: 'readyForQa',
  reject: 'readyForQa',
  reopen: 'verified',
};

export function transition(scope: Scope, defect: Defect, change: Change): Result {
  const grant = access(scope, defect.projectId, change.kind);
  if (grant !== 'allowed') return { ok: false, reason: grant };
  if (change.kind === 'submit' && !change.reference.trim()) {
    return { ok: false, reason: 'invalidReference' };
  }
  if (source[change.kind] !== defect.state) return { ok: false, reason: 'conflict' };
  switch (change.kind) {
    case 'claim':
      return {
        ok: true,
        defect: { ...defect, state: 'inProgress', claimant: scope.actorId },
      };
    case 'submit':
      if (defect.claimant !== scope.actorId) return { ok: false, reason: 'forbidden' };
      return { ok: true, defect: { ...defect, state: 'readyForQa', fix: change.reference } };
    case 'verify':
      return { ok: true, defect: { ...defect, state: 'verified' } };
    case 'reject':
    case 'reopen':
      return { ok: true, defect: { ...defect, state: 'open', claimant: null } };
  }
}
