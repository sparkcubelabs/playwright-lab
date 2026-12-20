import type { Defect } from './defects.js';

export interface Check {
  readonly key: string;
  readonly mandatory: boolean;
  readonly result: 'pending' | 'passed' | 'failed';
}

export interface Evidence {
  readonly checks: readonly Check[];
  readonly defects: readonly Pick<Defect, 'blocking' | 'state'>[];
  readonly revision: number;
  readonly approvedRevision: number | null;
}

export function freshChecks(template: readonly Pick<Check, 'key' | 'mandatory'>[]): Check[] {
  return template.map(({ key, mandatory }) => ({ key, mandatory, result: 'pending' }));
}

// Always supply the entire candidate snapshot, before any presentation filters.
export function readiness(evidence: Evidence) {
  const mandatory = evidence.checks.filter((check) => check.mandatory);
  const outstanding = mandatory
    .filter((check) => check.result !== 'passed')
    .map(({ key, result }) => ({ key, result }));
  const blockers = evidence.defects.filter(
    (defect) => defect.blocking && defect.state !== 'verified',
  ).length;
  const empty = mandatory.length === 0;
  const eligible = !empty && outstanding.length === 0 && blockers === 0;
  const approved = eligible && evidence.approvedRevision === evidence.revision;
  const status = !eligible ? 'blocked' : approved ? 'approved' : 'readyForReview';
  return { status, empty, outstanding, blockers };
}
