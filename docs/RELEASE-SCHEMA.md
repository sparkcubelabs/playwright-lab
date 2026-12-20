# Release Readiness Board schema

Use the [migration runner](MIGRATIONS.md) only against a dedicated lab database. The v1 service remains in memory. Apply both migrations in order. Never use down-one as a data reset.

## Storage rules

[Projects](../apps/backend/migrations/1797760000000-projects.js) creates users, projects, memberships, check templates, candidates and copied checks. A user has one role per project. A candidate has one build identifier per project and independent evidence and decision counters. The QA creator must belong to that project. Copy template keys and mandatory flags in the candidate creation transaction. The result defaults to pending. There is deliberately no link back to a mutable template.

[Evidence](../apps/backend/migrations/1797760001000-evidence.js) adds defects, approvals and audit events. A defect can reference only a developer in its project. Open defects carry no claim and may retain their previous fix. Severity is free text pending the API contract. The blocking flag is explicit.

One active approval can reference the current evidence revision. Close it before advancing the revision. Invalidation retains the original row. Revocation requires a project reviewer and a nonblank reason. Role references assume fixed seeded memberships. Future role changes would require a history policy. Read audit events ordered by occurred_at and id. Ordinary update, delete and truncate statements are rejected. The schema owner can still change its own triggers.

## Transaction boundary

The adapter must lock the candidate, authorize the actor, check the validator and readiness, then write changes, versions and an audit event on one connection. Constraints alone do not enforce legal transitions, approval eligibility or audit completeness. Session storage and authentication belong to the authentication milestone. No credentials or real user records ship with these migrations.

## Qualification

The Node catalog checks validate discovery and emitted SQL structure. The [live fixture](../tests/migrations/schema.mjs) exercises empty creation and reversal, seeded upgrade, duplicate and foreign records, retained evidence, reviewer changes, rollback guards and audit ordering. The C2 kit runs it through the repository runner in disposable clusters and compares restored state including sequence positions. It records source and target checks separately. A database execution is required to claim recovery.

The second rollback refuses any evidence rows. The first rollback refuses any users or projects. Restore a verified backup for populated deployments. Both guards lock the relevant tables before inspecting them.
