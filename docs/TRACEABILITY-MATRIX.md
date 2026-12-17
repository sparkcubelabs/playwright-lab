# Sparkcube Task Manager — traceability matrix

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

- Run `python3 scripts/check_docs.py` for current FR, AC, NFR, decision, test ID and non-test check counts. Use `--baseline` for the pre-implementation acceptance gate. All functional ACs are mapped; this is specification coverage, not execution coverage. One planned test ID may represent multiple data-driven examples; it is not an executed test count.
- PLANNED: identified but not implemented. IMPLEMENTED: test exists, regardless of execution outcome. Execution outcomes (PASS/FAIL/SKIPPED/NOT RUN) are recorded separately with evidence when execution exists.
- Update this matrix when approved criteria or tests change. Multiple IDs can reference the same executable scenario if coverage is explicit; do not inflate execution counts. Never renumber or redefine existing canonical ACs for convenience.
