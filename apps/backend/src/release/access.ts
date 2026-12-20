export type Role = 'viewer' | 'developer' | 'qa' | 'reviewer';
export type Action =
  | 'read'
  | 'createCandidate'
  | 'recordCheck'
  | 'report'
  | 'claim'
  | 'submit'
  | 'verify'
  | 'reject'
  | 'reopen'
  | 'approve'
  | 'revoke';

export interface Membership {
  readonly userId: string;
  readonly projectId: string;
  readonly role: Role;
}

export interface Scope {
  readonly actorId: string;
  readonly projectId: string;
  readonly memberships: readonly Membership[];
}

const permissions: Record<Role, readonly Action[]> = {
  viewer: ['read'],
  developer: ['read', 'claim', 'submit'],
  qa: ['read', 'createCandidate', 'recordCheck', 'report', 'verify', 'reject', 'reopen'],
  reviewer: ['read', 'approve', 'revoke'],
};

// Identity and membership come from trusted server state. Ownership depends on the defect.
export function access(scope: Scope, resourceProject: string, action: Action) {
  if (resourceProject !== scope.projectId) return 'hidden';
  const member = scope.memberships.find(
    (row) => row.userId === scope.actorId && row.projectId === scope.projectId,
  );
  if (!member) return 'hidden';
  if (!Object.hasOwn(permissions, member.role)) return 'forbidden';
  return permissions[member.role].includes(action) ? 'allowed' : 'forbidden';
}
