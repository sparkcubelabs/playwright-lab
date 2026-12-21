# Sparkcube Playwright Lab — traceability matrix

The opening sections cover the v1 Task Manager. Jump to the [Release Readiness Board](#release-readiness-board) for v2.0.0 or see the [roadmap](ROADMAP-v2.md) for the original plan.

Each row links a test objective to its primary requirement. IMPLEMENTED identifies a source test. For run-specific results and the distinction between IDs and executions, see the [release checklist](RELEASE.md). The [requirements](REQUIREMENTS.md) remain authoritative.

## 1. Functional traceability

| FR ID | AC ID | Test case ID | Layer | Verification objective | Status |
| --- | --- | --- | --- | --- | --- |
| FR-001 | AC-FR001-01 | TC-E2E-FR001-01 | E2E | Seed tasks; assert each visible title, status and priority. | IMPLEMENTED |
| FR-001 | AC-FR001-01 | TC-API-FR001-01 | API | GET list returns 200 with expected task objects. | IMPLEMENTED |
| FR-001 | AC-FR001-02 | TC-E2E-FR001-02 | E2E | Empty backend state displays empty message. | IMPLEMENTED |
| FR-001 | AC-FR001-03 | TC-E2E-FR001-03 | E2E | Hold list response; assert loading indicator before release. | IMPLEMENTED |
| FR-002 | AC-FR002-01 | TC-API-FR002-01 | API | POST valid explicit fields; verify 201, returned task and retrieval. | IMPLEMENTED |
| FR-002 | AC-FR002-02 | TC-API-FR002-02 | API | POST empty/101-character title; verify 400 problem response and no creation. | IMPLEMENTED |
| FR-002 | AC-FR002-03 | TC-E2E-FR002-03 | E2E | Create valid task in UI; verify it appears in list. | IMPLEMENTED |
| FR-003 | AC-FR003-01 | TC-API-FR003-01 | API | PATCH supplied valid edit; verify 200 and updated fields. | IMPLEMENTED |
| FR-003 | AC-FR003-01 | TC-E2E-FR003-01 | E2E | Edit task through UI; verify visible result. | IMPLEMENTED |
| FR-003 | AC-FR003-02 | TC-API-FR003-02 | API | PATCH missing valid UUID; verify 404. | IMPLEMENTED |
| FR-003 | AC-FR003-03 | TC-API-FR003-03 | API | PATCH invalid title; verify 400 and original task unchanged. | IMPLEMENTED |
| FR-004 | AC-FR004-01 | TC-API-FR004-01 | API | DELETE existing ID; verify 204 empty body and absence in list. | IMPLEMENTED |
| FR-004 | AC-FR004-01 | TC-E2E-FR004-01 | E2E | Confirm deletion of existing task; verify it disappears. | IMPLEMENTED |
| FR-004 | AC-FR004-01 | TC-E2E-FR004-03 | E2E | Verify accessible deletion confirmation dialog; cancel leaves data unchanged (D-UI-001). | IMPLEMENTED |
| FR-004 | AC-FR004-02 | TC-API-FR004-02 | API | DELETE missing valid UUID; verify 404. | IMPLEMENTED |
| FR-005 | AC-FR005-01 | TC-API-FR005-01 | API | Set each allowed enum; verify returned and retrieved status. | IMPLEMENTED |
| FR-005 | AC-FR005-01 | TC-E2E-FR005-01 | E2E | Change task status through UI; verify visible status. | IMPLEMENTED |
| FR-005 | AC-FR005-02 | TC-API-FR005-02 | API | PATCH unsupported status; verify 400 and unchanged task. | IMPLEMENTED |
| FR-005 | AC-FR005-03 | TC-INT-FR005-03 | INT | Use controlled clock; verify updatedAt advances on status change. | IMPLEMENTED |
| FR-006 | AC-FR006-01 | TC-API-FR006-01 | API | Filter by valid status; assert exact matching set. | IMPLEMENTED |
| FR-006 | AC-FR006-01 | TC-E2E-FR006-01 | E2E | Select status filter; verify matching visible tasks. | IMPLEMENTED |
| FR-006 | AC-FR006-02 | TC-API-FR006-02 | API | Omit filter; verify all seeded tasks returned. | IMPLEMENTED |
| FR-007 | AC-FR007-01 | TC-API-FR007-01 | API | Search title substring with different case; verify exact set. | IMPLEMENTED |
| FR-007 | AC-FR007-01 | TC-E2E-FR007-01 | E2E | Search title through UI; verify visible matches. | IMPLEMENTED |
| FR-007 | AC-FR007-02 | TC-API-FR007-02 | API | Empty query returns all seeded tasks. | IMPLEMENTED |
| FR-007 | AC-FR007-03 | TC-API-FR007-03 | API | Nonmatching query returns empty tasks array. | IMPLEMENTED |
| FR-008 | AC-FR008-01 | TC-UNIT-FR008-01 | UNIT | Trim whitespace-only title; reject. | IMPLEMENTED |
| FR-008 | AC-FR008-01 | TC-API-FR008-01 | API | POST whitespace-only title; verify 400. | IMPLEMENTED |
| FR-008 | AC-FR008-02 | TC-UNIT-FR008-02 | UNIT | Accept trimmed lengths 1/100; reject 101. | IMPLEMENTED |
| FR-008 | AC-FR008-03 | TC-UNIT-FR008-03 | UNIT | Accept 500-character description; reject 501. | IMPLEMENTED |
| FR-008 | AC-FR008-03 | TC-API-FR008-03 | API | POST 501-character description; verify 400. | IMPLEMENTED |
| FR-009 | AC-FR009-01 | TC-E2E-FR009-01 | E2E | Verify empty UI with no tasks (can share scenario with AC-FR001-02). | IMPLEMENTED |
| FR-009 | AC-FR009-02 | TC-E2E-FR009-02 | E2E | Verify loading UI while controlled response is pending. | IMPLEMENTED |
| FR-009 | AC-FR009-03 | TC-E2E-FR009-03 | E2E | Exercise non-2xx and network failure separately; verify visible error in both cases (D-UI-001). | IMPLEMENTED |
| FR-010 | AC-FR010-01 | TC-UNIT-FR010-01 | UNIT | Compute totals by status and priority from known fixture; statistics reflect filtered task list (D-UI-001). | IMPLEMENTED |
| FR-010 | AC-FR010-01 | TC-E2E-FR010-01 | E2E | Verify total, status and priority counts against displayed tasks before and after filtering (D-UI-001). | IMPLEMENTED |
| FR-010 | AC-FR010-02 | TC-E2E-FR010-02 | E2E | Mutate list through UI; verify updated statistics. | IMPLEMENTED |
| FR-002 | AC-FR002-01 | TC-INT-FR002-04 | INT | Verify HTTP adapter persists valid creation and exposes retrieve, update, list and delete behavior. | IMPLEMENTED |
| FR-002 | AC-FR002-02 | TC-INT-FR002-05 | INT | Verify Express validation problem details and zero insertion. | IMPLEMENTED |
| FR-003 | AC-FR003-03 | TC-INT-FR003-04 | INT | Verify invalid HTTP PATCH leaves all stored fields unchanged. | IMPLEMENTED |
| FR-006 | AC-FR006-01 | TC-INT-FR006-03 | INT | Verify HTTP query parsing and exact combined filter matches. | IMPLEMENTED |
| FR-006 | AC-FR006-02 | TC-UNIT-FR006-04 | UNIT | Verify frontend request omits empty filters and returns response list. | IMPLEMENTED |
| FR-007 | AC-FR007-01 | TC-UNIT-FR007-04 | UNIT | Verify frontend client trims and encodes search, supplies status and forwards cancellation signal. | IMPLEMENTED |
| FR-002 | AC-FR002-01 | TC-UNIT-FR002-06 | UNIT | Verify frontend client constructs JSON POST; transport only. | IMPLEMENTED |
| FR-003 | AC-FR003-01 | TC-UNIT-FR003-05 | UNIT | Verify frontend client constructs partial JSON PATCH; transport only. | IMPLEMENTED |
| FR-004 | AC-FR004-01 | TC-UNIT-FR004-04 | UNIT | Verify frontend client sends DELETE and accepts bodyless 204. | IMPLEMENTED |
| FR-009 | AC-FR009-03 | TC-UNIT-FR009-04 | UNIT | Verify HTTP problem detail and fallback error propagation; UI visibility tested in E2E. | IMPLEMENTED |
| FR-009 | AC-FR009-03 | TC-UNIT-FR009-05 | UNIT | Verify transport rejection and cancellation propagation without retry; UI visibility tested in E2E. | IMPLEMENTED |
| FR-002 | AC-FR002-01 | TC-INT-FR002-07 | INT | Preserve a rejected draft and reset it on successful creation. | IMPLEMENTED |
| FR-002 | AC-FR002-01 | TC-INT-FR002-08 | INT | Prevent duplicate saves during an outstanding request. | IMPLEMENTED |
| FR-003 | AC-FR003-03 | TC-INT-FR003-06 | INT | Clear validation feedback when cancelling an invalid edit. | IMPLEMENTED |
| FR-003 | AC-FR003-01 | TC-INT-FR003-07 | INT | Send edits for the selected ID and refresh the view. | IMPLEMENTED |
| FR-004 | AC-FR004-01 | TC-INT-FR004-05 | INT | Keep the task after a rejected deletion and clear its editor after success. | IMPLEMENTED |
| FR-006 | AC-FR006-01 | TC-INT-FR006-05 | INT | Combine filters and retain the search when status is cleared. | IMPLEMENTED |
| FR-007 | AC-FR007-01 | TC-INT-FR007-05 | INT | Keep newer results when an obsolete request completes late. | IMPLEMENTED |
| FR-008 | AC-FR008-01 | TC-INT-FR008-04 | INT | Block whitespace and oversized drafts before transport (also AC-FR008-02 and AC-FR008-03). | IMPLEMENTED |
| FR-009 | AC-FR009-03 | TC-INT-FR009-06 | INT | Recover from a failed list request on explicit retry. | IMPLEMENTED |
| FR-009 | AC-FR009-02 | TC-INT-FR009-07 | INT | Cancel an outstanding load on unmount. | IMPLEMENTED |

## 2. Non-functional and API contract verification

These entries include review and CI gates; they are not all executable test cases. They reference existing NFRs or the API contract, not invented functional ACs.

| Reference | Verification ID | Verification | Status |
| --- | --- | --- | --- |
| NFR-001 | CHECK-NFR001-01 | Measure baseline before agreeing numerical targets; deferred performance milestone. | PLANNED (deferred) |
| NFR-002 | CHECK-NFR002-01 | Run opt-in three-repeat, two-worker API/Chromium/advanced suites and independent reverse-order browser spec groups; inspect isolation, reports and any failure (3B.16D). | IMPLEMENTED |
| NFR-003 | CHECK-NFR003-01 | Review application/test boundaries and dependency direction. | PLANNED |
| NFR-004 | TC-API-NFR004-01 | Verify problem content type, status and no sensitive internals in errors. | IMPLEMENTED |
| NFR-004 | TC-E2E-NFR004-02 | Verify user-supplied text is rendered safely, not executed. | IMPLEMENTED |
| NFR-005 | CHECK-NFR005-01 | Run Chromium baseline and advanced suites; reuse baseline scenarios on Firefox and WebKit in separate hosted jobs (3B.16C). | IMPLEMENTED |
| NFR-005 | TC-E2E-NFR005-02 | At three viewport sizes, verify a task journey and no document or dialog horizontal overflow with boundary-length content. | IMPLEMENTED |
| NFR-006 | TC-E2E-NFR006-01 | Verify accessible form names and keyboard interactions; review semantic HTML. | IMPLEMENTED |
| NFR-006 | TC-E2E-NFR006-02 | Axe scan settled empty state against selected A/AA tags; retain incomplete checks. | IMPLEMENTED |
| NFR-006 | TC-E2E-NFR006-03 | Axe scan populated task list and form with synthetic data. | IMPLEMENTED |
| NFR-006 | TC-E2E-NFR006-04 | Axe scan visible deletion confirmation dialog; cancel without deleting. | IMPLEMENTED |
| NFR-007 | CHECK-NFR007-01 | Review install scripts, lockfile, registry metadata and npm audit output. | PLANNED |
| API contract | TC-API-CONTRACT-01 | GET /api/health returns 200 and expected status body. | IMPLEMENTED |
| API contract | TC-API-CONTRACT-02 | GET /api/tasks/:id returns expected task or 404 for missing valid UUID. | IMPLEMENTED |
| API contract | TC-API-CONTRACT-03 | Reject pagination query parameters with HTTP 400 (D-API-003). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-04 | POST title only; verify trimmed title, TODO/MEDIUM defaults, absent description, UUID v4 and UTC server timestamps (D-DM-001/002/003, D-API-004). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-05 | POST missing title, unknown/server-owned fields, null, malformed JSON, non-object bodies and invalid types/enums; verify 400 and no creation (D-API-004). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-06 | PATCH valid partial update preserves omitted fields, empty description clears it; reject empty, malformed/non-object, unknown/immutable, null or invalid values without changing any stored field (D-API-001). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-07 | GET/PATCH/DELETE with malformed UUID return 400; valid missing UUID returns 404; invalid requests leave data unchanged (D-API-004). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-08 | GET list with trimmed literal search and status verifies AND composition; whitespace-only search has no restriction; invalid status and repeated/unsupported parameters return 400 (D-API-002). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-09 | Use controlled timestamps and IDs; verify newest-first ordering and ascending ID tie-breaker (D-DM-004). | IMPLEMENTED |
| API contract | TC-API-CONTRACT-10 | Verify the health response through the Vitest HTTP adapter fixture. | IMPLEMENTED |
| API contract | TC-API-CONTRACT-11 | Verify malformed and oversized JSON yield safe 400 problem responses with no insertion. | IMPLEMENTED |
| API contract | TC-API-CONTRACT-12 | Verify unmatched routes, missing valid UUIDs and malformed UUIDs map to the appropriate problem responses. | IMPLEMENTED |
| NFR-004 | TC-INT-NFR004-03 | Inject an unexpected repository failure; verify exact redacted HTTP 500 problem response. | IMPLEMENTED |

## 3. Status and maintenance

- Run `python3 scripts/check_docs.py` for current FR, AC, NFR, decision, test ID and non-test check counts. Reserve `--baseline` for the historical 3B.02 snapshot. All functional ACs are mapped; this is specification coverage, not execution coverage. One planned test ID may represent multiple data-driven examples; it is not an executed test count.
- PLANNED: identified but not implemented. IMPLEMENTED: test exists, regardless of execution outcome. Execution outcomes (PASS/FAIL/SKIPPED/NOT RUN) are recorded separately with evidence when execution exists.
- Update this matrix when approved criteria or tests change. Multiple IDs can reference the same executable scenario if coverage is explicit; do not inflate execution counts. Never renumber or redefine existing canonical ACs for convenience.

## Release Readiness Board

The [domain policy suite](DOMAIN-POLICIES.md) covers the unit objectives. IMPLEMENTED means a test or check covers the stated objective. A partially covered objective stays PLANNED. The document checker counts v1 and v2 IDs together. Run manifests record execution results.

- [Application HTTP checks](../tests/board-lab/application.mjs) — TC-API-FR101-01 exercises session expiry, rotation and logout.
- [React journeys](../tests/board-lab/application.mjs) — TC-E2E-FR104-01 covers separate developer and QA sessions. TC-E2E-FR107-02 checks the stale desktop decision after a mobile reopen.
- [PostgreSQL adapter](../tests/migrations/board.mjs) — TC-INT-FR107-03 controls both lock orders with separate clients.
- [Coverage checks](../scripts/run_evidence.py) and [regressions](../scripts/test_policy_coverage.py) — CHECK-NFR101-01 checks each application and rejects missing or insufficient coverage.
- [Contract runner](../contracts/v2/check.py) and [operations](../tests/release/operations.mjs) — CHECK-NFR103-01 validates examples and runs the separate Postman workflow on a fresh seed.
- [Release verifier](../tests/release/verify.py) and [candidate checks](../tests/release/candidate.py) — CHECK-NFR110-01 checks identities, suite counts, required steps and evidence files.

| FR ID | AC ID | Test case ID | Layer | Verification objective | Status |
| --- | --- | --- | --- | --- | --- |
| FR-101 | AC-FR101-01 | TC-API-FR101-01 | API | Replay the old cookie after login, logout and simulated expiry. Expect 401. | IMPLEMENTED |
| FR-101 | AC-FR101-02 | TC-API-FR101-02 | API | Exercise every role/action pair and substitute a foreign project or child ID. Verify denial and unchanged data. | PLANNED |
| FR-101 | AC-FR101-03 | TC-API-FR101-03 | API | Compare invalid and valid submissions, including logout. | PLANNED |
| FR-102 | AC-FR102-01 | TC-API-FR102-01 | API | Seed matching, unrelated and foreign records. Compare exact ordered IDs. | PLANNED |
| FR-102 | AC-FR102-02 | TC-INT-FR102-02 | INT | Resolve responses out of order, reload and switch projects. Check list and totals. | PLANNED |
| FR-103 | AC-FR103-01 | TC-INT-FR103-01 | INT | Confirm only QA can create. Race two authorized creates. Check one committed candidate and one creation event. | PLANNED |
| FR-103 | AC-FR103-02 | TC-API-FR103-02 | API | Create a second build after approval and compare both checklists. | PLANNED |
| FR-104 | AC-FR104-01 | TC-E2E-FR104-01 | E2E | Use independent QA and developer sessions. Confirm ownership and the submitted fix. | IMPLEMENTED |
| FR-104 | AC-FR104-02 | TC-UNIT-FR104-02 | UNIT | Enumerate legal edges, forbidden transitions and non-owner submissions. | IMPLEMENTED |
| FR-105 | AC-FR105-01 | TC-UNIT-FR105-01 | UNIT | Test each cause alone and in combination. Include optional failures, high-severity nonblockers and low-severity blockers. | IMPLEMENTED |
| FR-105 | AC-FR105-02 | TC-API-FR105-02 | API | Change the last failing result and verify the complete reason list and status. | PLANNED |
| FR-105 | AC-FR105-03 | TC-E2E-FR105-03 | E2E | Filter out a blocker. Assert the list is empty and approval remains unavailable. | PLANNED |
| FR-106 | AC-FR106-01 | TC-API-FR106-01 | API | Check approval, duplicate approval, empty reason and revocation by another reviewer in the same project. Check persisted state. | PLANNED |
| FR-106 | AC-FR106-02 | TC-INT-FR106-02 | INT | Edit nonblocking evidence after approval. Expect Ready for review and no active approval. | PLANNED |
| FR-107 | AC-FR107-01 | TC-API-FR107-01 | API | Use the project-scoped decision ETag. Check all three outcomes and verify no decision event was added. | PLANNED |
| FR-107 | AC-FR107-02 | TC-E2E-FR107-02 | E2E | Open on desktop, reopen a blocker on mobile, submit the old revision and check both views. | IMPLEMENTED |
| FR-107 | AC-FR107-03 | TC-INT-FR107-03 | INT | Use separate PostgreSQL clients and explicit barriers to exercise both commit orders. | IMPLEMENTED |
| FR-108 | AC-FR108-01 | TC-INT-FR108-01 | INT | Fail the event insert, verify rollback and check a successful write after restart. | PLANNED |
| FR-108 | AC-FR108-02 | TC-API-FR108-02 | API | Seed equal timestamps. Verify order, project boundaries and absence of secrets. | PLANNED |
| FR-109 | AC-FR109-01 | TC-INT-FR109-01 | INT | Simulate delayed requests and invalid edits. Check field feedback and retained values. | PLANNED |
| FR-109 | AC-FR109-02 | TC-E2E-FR109-02 | E2E | Drop the response after commit. Verify one change and one event. | PLANNED |
| FR-110 | AC-FR110-01 | TC-E2E-FR110-01 | E2E | Compare chart totals with the accessible summary for empty and populated data. | PLANNED |

| Reference | Verification ID | Objective | Status |
| --- | --- | --- | --- |
| NFR-101 | CHECK-NFR101-01 | Read individual V8 summaries and fail missing or below-floor results. | IMPLEMENTED |
| NFR-102 | TC-UNIT-NFR102-01 | Exercise denial paths and invert one key rule to prove the suite detects it. | IMPLEMENTED |
| NFR-103 | CHECK-NFR103-01 | Validate operations, run collection from a clean seed and inspect documentation examples. | IMPLEMENTED |
| NFR-104 | TC-E2E-NFR104-01 | Exercise rotation, long values, focus recovery and the blocker workflow. | PLANNED |
| NFR-105 | TC-E2E-NFR105-01 | Scan key states with axe and verify keyboard behavior and focus order. | PLANNED |
| NFR-106 | TC-INT-NFR106-01 | Run repeated suites with isolated databases, project fixtures and reversed file order. | PLANNED |
| NFR-107 | TC-INT-NFR107-01 | Send synthetic sentinel values and inspect logs and metrics for leaks. | PLANNED |
| NFR-108 | CHECK-NFR108-01 | Record dataset size, request mix, duration, error rate and p95. Review budgets before enforcing them. | PLANNED |
| NFR-109 | TC-INT-NFR109-01 | Rehearse empty migration, upgrade, backup restore and startup readiness after database loss. | PLANNED |
| NFR-110 | CHECK-NFR110-01 | Reject missing evidence, unexpected skips, mismatched identities and failed required suites. | IMPLEMENTED |
