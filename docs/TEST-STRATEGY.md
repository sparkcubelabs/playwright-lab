# Sparkcube Task Manager — test strategy

Status: Vitest passed 35/35 and Playwright API passed 27/27 locally. Chromium smoke and E2E passed 18/18 locally. Phase 3B.10 passed all nine local evidence gates on December 16, 2026; Phase 3B.11 first hosted run passed at commit 430964e (all nine gates, 80/80 tests). See [Requirements](REQUIREMENTS.md) and [Traceability](TRACEABILITY-MATRIX.md).

## 1. Scope and risk

Use the smallest effective test layer for each risk. Browser tests cover critical user journeys; API tests verify HTTP contracts; unit and integration tests cover business rules and failure paths. Some deliberate overlap is justified for end-to-end confidence. Risk priorities below are qualitative design judgments, not measured probabilities.

| Risk ID | Risk | Priority | Coverage references |
| --- | --- | --- | --- |
| R-001 | Task creation fails or loses data | P0 | FR-002, FR-008 |
| R-002 | Editing corrupts data or status | P0 | FR-003, FR-005 |
| R-003 | Deletion fails or affects wrong task | P0 | FR-004 |
| R-004 | Input validation bypass | P0 | FR-008, NFR-004 |
| R-005 | Wrong list/filter/search results | P1 | FR-001, FR-006, FR-007 |
| R-006 | Incorrect loading/empty/error UI | P1 | FR-009 |
| R-007 | Sensitive error data exposed | P0 | NFR-004 |
| R-008 | Shared state makes tests order-dependent | P0 | NFR-002, D-008 |
| R-009 | Wrong statistics | P1 | FR-010 |
| R-010 | Compatibility or accessibility gaps | P1 | NFR-005, NFR-006 |

P0: release blocker; P1: cover for the agreed release scope or document human-approved deferral. Lower-risk enhancements may be deferred. No arbitrary coverage percentage or performance SLA.

## 2. Testing layers

| Layer | Framework | Focus |
| --- | --- | --- |
| Unit | Vitest | Pure validation, status/filter/search/statistics logic; component behavior when tooling is approved |
| Integration | Vitest | Service + repository, failure handling and real boundary interactions |
| API | Playwright APIRequestContext | HTTP status, response shape, persistence effects, error media type and RFC 9457 |
| E2E | Playwright | Critical browser journeys and visible states; real backend for core flows |

Cover equivalence partitions, boundary lengths (title 0/1/100/101 after trim; description 0/500/501), defaults, server-owned fields, malformed JSON/UUIDs, invalid types/enums, missing records, search/filter composition, deterministic ordering, and state transitions. Use controlled network interception only for targeted loading/error tests; do not present mocked flows as full-stack evidence. Do not add tests for unapproved behavior. The accepted initial decisions are in REQUIREMENTS.md section 6. Verify failed writes do not mutate data; test omitted PATCH fields, explicit description clearing, deletion cancellation, network failures and filtered statistics.

## 3. Test isolation and data

- Unit/integration: instantiate a fresh repository/service for each test; inject deterministic clock/ID sources where useful. Do not rely on wall-clock sleeps to check timestamps.
- API: a test-scoped fixture creates a fresh repository/service/Express app and binds an HTTP server to port 0 on loopback. A fresh APIRequestContext sends real HTTP requests; teardown disposes context and closes the server. In-process repository seeding is limited to deterministic ordering and fault injection tests. Browser: a fresh Express app and Vite preview of the built frontend start on loopback ephemeral ports per test; teardown closes both. The full browser suite reuses this lifecycle and a test-scoped TaskPage Page Object. Never expose a production-accessible reset endpoint.
- One worker initially for shared-state Playwright tests. Do not run separate suites concurrently against the same mutable backend. Unique IDs alone do not isolate list/filter/statistics assertions. Fresh browser context does not reset backend state.
- Arrange only the fixtures needed, run the operation, assert behavior, dispose contexts/processes in teardown even on failure. No production data. Tests must work alone and in any order.
- Later enable isolated per-worker backend instances or equivalent data isolation, then demonstrate parallel execution. Transaction rollback applies only to future database-backed tests where appropriate.

## 4. Playwright standards

Prefer role/name, labels and visible text; use test IDs for deliberate stable contracts. CSS only when appropriate; XPath last resort. Use locator auto-waiting and retrying web-first assertions. No arbitrary sleeps or unnecessary explicit waits. Keep Page Objects small and focused on reusable user interactions; assertions belong where they express test intent. Use clear TC IDs, fixture-based setup and diagnostic traces. Avoid excessive abstractions, force clicks, and retries that mask flaky behavior.

Official reference: [Playwright best practices](https://playwright.dev/docs/best-practices), [locators](https://playwright.dev/docs/locators), [API testing](https://playwright.dev/docs/api-testing).

## 5. Browser and accessibility coverage

| Target | Status |
| --- | --- |
| Chromium | Initial local/CI target; native Chromium smoke and all 17 E2E scenarios passed |
| Firefox / WebKit | Later compatibility expansion |
| Branded Safari / mobile | Not initial coverage; WebKit is not proof of Safari compatibility |

Basic semantic HTML, accessible form labels and keyboard navigation apply initially. Comprehensive automated accessibility (e.g. axe) is deferred. Expand browser support only after stable initial tests and verified runner/browser compatibility. API tests do not need to be rerun per browser merely for browser coverage.

## 6. Evidence, reporting and gates

Configured: separate Playwright HTML and JUnit reports, browser failure traces/screenshots, Vitest JUnit and optional V8 text/HTML/LCOV/JSON-summary coverage. Coverage includes application TS/TSX source including untested files; it measures Vitest execution only, not API/browser test coverage. No numeric coverage threshold is approved. The local evidence runner captures one run of each gate and its exit code, logs, commit/dirty status, lockfile digest, runtime/tool versions and JUnit results in a unique ignored run directory. Missing or invalid expected reports fail evidence acceptance. Inspect/redact raw artifacts before sharing. CI uploads available run-specific evidence on completion (including test failure, excluding cancellation), with 14-day retention and hidden files excluded. See [CI guide](CI.md). Report flaky tests and diagnose rather than suppress them.

Documentation gate: `python3 scripts/check_docs.py` checks structure and traceability; semantic review remains mandatory. Use `--baseline` before implementation.

Entry: approved relevant requirements and decisions, implemented test target, verified dependencies, deterministic setup and reachable environment. Exit for initial release: in-scope criteria mapped to actual tests or review evidence; lint/typecheck/build pass; unit/integration/API and supported Chromium E2E pass; no unresolved blocking defects or high/critical dependency findings without documented human exception. Vitest and Playwright API are included in the local validation gate; Run `npm run test:browser` separately for Chromium smoke and full E2E acceptance; the CI workflow runs the full evidence suite and verifies clean commit identity; hosted acceptance requires the actual run. Execution results require actual run evidence.

Run `npm audit` from first dependency installation, review all findings and installation scripts, retain lockfile; audit is a point-in-time check. Do not introduce thresholds or claim absence of risk. Performance benchmarking and broader observability are deferred. See [AGENTS.md](../AGENTS.md) for approval and reporting policy.
