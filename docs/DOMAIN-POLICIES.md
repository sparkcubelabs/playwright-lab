# Release Readiness Board domain policies

Phase 4.04 implements pure functions for [the approved rules](REQUIREMENTS.md#release-readiness-board). Existing v1 Task Manager endpoints stay unchanged. These functions do not authenticate a user, validate raw HTTP input, persist history or deploy software.

## Project access

A trusted caller supplies the authenticated identity, selected project and server-side memberships. The resource must belong to that project. Missing membership and foreign resources yield `hidden` before role checks. A role from a different project cannot grant access. Unknown roles and unlisted actions are denied. Exactly one membership per user and project is a data invariant.

| Role | Read | Candidate and checks | Defect operations | Decisions |
| --- | --- | --- | --- | --- |
| Viewer | Yes | None | None | None |
| Developer | Yes | None | Claim, submit own fix | None |
| QA engineer | Yes | Create, record | Report, verify, reject, reopen | None |
| Release reviewer | Yes | None | None | Approve, revoke with reason |

[Access](../apps/backend/src/release/access.ts) handles project and role only. Use [transition](../apps/backend/src/release/defects.ts) for defect ownership and legal moves. D-RB-001 limits candidate creation to QA. The caller must enforce parent and child relationships inside the transaction before invoking a policy.

## Defect lifecycle

| From | Action | To | Condition or effect |
| --- | --- | --- | --- |
| New report | Report | Open | QA sets an explicit blocking flag, no claimant |
| Open | Claim | In progress | Assign the acting developer |
| In progress | Submit | Ready for QA | Current claimant supplies a nonblank fix reference |
| Ready for QA | Verify | Verified | QA confirms the fix |
| Ready for QA | Reject | Open | Clear the claim |
| Verified | Reopen | Open | Clear the claim and recalculate readiness |

All other state/action pairs conflict for an authorized actor with valid input. A rejected or reopened defect retains its previous reference as evidence. Only a fresh submission enters Ready for QA. The original object remains unchanged.

## Readiness and decision checks

[Readiness](../apps/backend/src/release/readiness.ts) consumes a complete candidate snapshot. A copied template starts with fresh pending results. An empty mandatory set blocks approval even if optional checks pass. Return every outstanding mandatory key and result. Count every flagged defect except Verified, independent of severity (D-RB-002). Filter only after computing the global decision.

| Evidence | Decision state |
| --- | --- |
| Empty mandatory set, any outstanding mandatory check or any blocker | Blocked |
| Eligible with no approval for this revision | Ready for review |
| Eligible with an approval for this revision | Approved |

[Decision checks](../apps/backend/src/release/decision.ts) allow a current approval only when ready. Any same-project reviewer may revoke an active approval with a nonblank reason (D-RB-003). The caller validates the strong decision ETag and supplies its classification (D-RB-004). After authorization and input checks, missing precedes eligibility (428), stale precedes eligibility (412), and a current conflict maps to 409. Recompute after each real evidence change. The caller must advance the revision on changes, preserve it for no-ops, and preserve previous approval history.

## Evidence and boundaries

The [90 policy cases](../tests/unit/release-policy.test.ts) include all 44 role/action combinations, all 20 state/action pairs and ownership, readiness and decision boundaries. The [inversion check](../scripts/check_policy_mutations.py) uses Node's test runner on temporary copies. It switches the test import and local extensions, then independently inverts ownership and blocker logic. Each inversion must fail its named assertion. Replays are separate from Vitest totals. The [evidence runner](../scripts/run_evidence.py) requires a nonempty 100% branch result for each policy module alongside the global thresholds.

The [storage adapter](../apps/backend/src/storage/board.ts) handles locking, uniqueness and audit history. The [HTTP service](../apps/backend/src/board/server.ts) checks sessions, CSRF and decision validators. The [application rehearsal](../tests/board-lab/application.mjs) checks the API and React workflows. See the [verification matrix](TRACEABILITY-MATRIX.md#release-readiness-board) for individual objectives.
