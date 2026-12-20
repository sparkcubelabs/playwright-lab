import { access, type Scope } from './access.js';
import { readiness, type Evidence } from './readiness.js';

export type Decision = { kind: 'approve' } | { kind: 'revoke'; reason: string };

export function review(
  scope: Scope,
  candidate: Evidence & { readonly projectId: string },
  decision: Decision,
  precondition: 'missing' | 'stale' | 'current',
) {
  const grant = access(scope, candidate.projectId, decision.kind);
  if (grant !== 'allowed') return grant;
  if (decision.kind === 'revoke' && !decision.reason.trim()) return 'invalidReason';
  if (precondition === 'missing') return 'required';
  if (precondition !== 'current') return 'stale';
  const expected = decision.kind === 'approve' ? 'readyForReview' : 'approved';
  return readiness(candidate).status === expected ? 'allowed' : 'conflict';
}
