# Sparkcube Playwright Lab — test strategy

The opening sections cover the v1 Task Manager. Jump to the [Release Readiness Board](#release-readiness-board) for v2.0.0 or see the [roadmap](ROADMAP-v2.md) for the original plan.

The [traceability matrix](TRACEABILITY-MATRIX.md) maps specifications to test objectives. Use the [release checklist](RELEASE.md) for run-specific acceptance.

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
| Unit | Vitest | Pure validation, status/filter/search/statistics logic |
| Integration | Vitest | Service + repository, failure handling and React component interactions |
| API | Playwright APIRequestContext | HTTP status, response shape, persistence effects, error media type and RFC 9457 |
| E2E | Playwright | Critical browser journeys and visible states; real backend for core flows |

Cover equivalence partitions, boundary lengths (title 0/1/100/101 after trim; description 0/500/501), defaults, server-owned fields, malformed JSON/UUIDs, invalid types/enums, missing records, search/filter composition, deterministic ordering, and state transitions. Use controlled network interception only for targeted loading/error tests; do not present mocked flows as full-stack evidence. Do not add tests for unapproved behavior. The accepted initial decisions are in REQUIREMENTS.md section 6. Verify failed writes do not mutate data; test omitted PATCH fields, explicit description clearing, deletion cancellation, network failures and filtered statistics.

## 3. Test isolation and data

- Unit/integration: instantiate a fresh repository/service for each test; inject deterministic clock/ID sources where useful. Do not rely on wall-clock sleeps to check timestamps.
- API: a test-scoped fixture creates a fresh repository/service/Express app and binds an HTTP server to port 0 on loopback. A fresh APIRequestContext sends real HTTP requests; teardown disposes context and closes the server. In-process repository seeding is limited to deterministic ordering and fault injection tests. Browser: a fresh Express app and Vite preview of the built frontend start on loopback ephemeral ports per test; teardown closes both. The full browser suite reuses this lifecycle and a test-scoped TaskPage Page Object. Never expose a production-accessible reset endpoint.
- One worker initially for shared-state Playwright tests. Do not run separate suites concurrently against the same mutable backend. Unique IDs alone do not isolate list/filter/statistics assertions. Fresh browser context does not reset backend state.
- Arrange only the fixtures needed, run the operation, assert behavior, dispose contexts/processes in teardown even on failure. No production data. Tests must work alone and in any order.
- The current test-scoped fixtures already provide independent repository/server instances and ephemeral ports. Retain one worker for the ordinary quality gates; 3B.16D introduces a dedicated two-worker full-parallel repeatability check. Transaction rollback applies only to future database-backed tests where appropriate.

## 4. Playwright standards

Prefer role/name, labels and visible text; use test IDs for deliberate stable contracts. CSS only when appropriate; XPath last resort. Use locator auto-waiting and retrying web-first assertions. No arbitrary sleeps or unnecessary explicit waits. Keep Page Objects small and focused on reusable user interactions; assertions belong where they express test intent. Use clear TC IDs, fixture-based setup and diagnostic traces. Avoid excessive abstractions, force clicks, and retries that mask flaky behavior.

Official reference: [Playwright best practices](https://playwright.dev/docs/best-practices), [locators](https://playwright.dev/docs/locators), [API testing](https://playwright.dev/docs/api-testing).

## 5. Browser and accessibility coverage

| Target | Status |
| --- | --- |
| Chromium | 18 Task Manager baseline cases, 15 advanced cases and 36 separate Storybook cases. The board rehearsal runs additional Chromium journeys. |
| Firefox / WebKit | Each engine repeats the 18 Task Manager baseline cases. The board also uses WebKit for the iPhone profile. |
| Physical devices and branded Safari | Record manual results separately. The Pixel 5 and iPhone 13 profiles emulate mobile browsers. |

Basic semantic HTML, accessible form labels and keyboard navigation remain mandatory. Phase 3B.16A/B adds a separate Chromium advanced suite, using the existing per-test fixture and no retries. Three axe scans cover the settled empty state, populated list/form and open deletion confirmation dialog. Axe selects WCAG 2.0/2.1 A/AA and 2.2 AA rule tags; detected violations fail the scan, and results (including incomplete checks) are retained as JSON attachments. Automated scans cannot establish WCAG conformance; manual screen-reader, keyboard and visual review remains necessary.

Phase 4.02B adds a fourth axe scan at 320 pixels in dark mode. The same journey checks system changes, keyboard selection, explicit preference persistence and return to System. Five component tests exercise storage reads, writes, invalid values, tab synchronization and cleanup. This provides partial evidence for NFR-105. Full board coverage remains planned.

Phase 4.02E checks fragment history, drawer bounds and scrolling, responsive thresholds, forced colors, reduced motion and empty guidance. A sixth axe scan covers the filtered dark state. The API assertions retain the machine-readable status values while browser assertions verify the displayed labels. [Design qualification](DESIGN-QUALIFICATION.md) describes the four separate visual cases.

Phase 4.02D adds four shell integration cases and three advanced Chromium journeys. Check first-Tab skip access, focus after fragment navigation, draft and filter retention, mobile focus wrapping and Escape, and the transition from an open tablet drawer to the desktop sidebar. A fifth axe scan covers the open drawer at 320 pixels in dark mode. These checks cover the Task Manager shell only.

Phase 4.02C adds five component tests for loading actions, field descriptions, native controls, summary content and feedback. TC-E2E-NFR006-01 also checks focus wrapping in both directions and focus return after Escape in the Radix confirmation dialog.

Three responsive scenarios use 320×800, 768×1024 and 1280×720 CSS-pixel viewports (not physical devices). Each creates maximum-length unbroken task content, checks document and dialog horizontal overflow (one-pixel rounding tolerance), cancels deletion, edits and deletes through the UI. The narrow-width styles permit filter controls to shrink and long dialog text to wrap. These are scoped compatibility checks under NFR-005, not new functional requirements. The initial 18 Chromium scenarios remain separate. No new browser or dependency other than the pinned axe integration is introduced in 3B.16A/B.

Compatibility jobs reuse the original 18 cases without changing functional expectations or creating new traceability IDs. Each engine runs with one worker, zero retries and isolated fixtures; no advanced axe/viewport specs run in these jobs. Acceptance requires both 18/18 JUnit results and separate evidence manifests and HTML reports for the same clean commit. The 510 expected hosted Vitest and browser executions include repeated cases, not additional unique test scenarios. Fedora can use native Chromium and Firefox with [containerized WebKit](../tests/release/README.md).

References: [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing), [axe-core](https://github.com/dequelabs/axe-core). Expand browser engines only after stable initial tests and verified runner/browser compatibility. API tests do not need to be rerun per browser merely for browser coverage.

## 6. Reliability check (NFR-002)

Use `npm run test:reliability` on a clean committed checkout. Run API, baseline Chromium and advanced Chromium suites with three repetitions each, two workers, full parallelism, zero retries and a five-minute timeout per Playwright invocation. Then run the baseline E2E spec files independently in reverse alphabetical order: tasks (9), states-and-quality (8), browser-smoke (1), with one worker and zero retries. This changes file-group execution order, not the internal order of every test. Each process writes separate reports. The 198 expected executions include repeated cases. No retry-based pass, arbitrary sleep, shared backend or relaxed assertion is permitted. The regular one-worker Chromium and compatibility jobs remain unchanged.

Accept the check only if the clean commit and lockfile stay unchanged, the build and all six test commands exit zero, and actual JUnit and HTML reports exist with the expected passing counts and no failures/skips. Diagnose failures from logs and available browser traces/screenshots before another run. This samples stability and isolation for the stated scope only; it is not a deterministic guarantee, statistical flake-rate estimate, Firefox/WebKit stress test or application load test. See [Playwright CLI](https://playwright.dev/docs/test-cli).

## 7. Targeted coverage improvement (3B.16E)

The December 17, 2026 local Vitest report at the 3B.16D baseline showed 37.14% global lines, 64.81% backend lines, 7.84% frontend lines, 97.22% domain lines and 100% frontend types/statistics lines. The HTTP adapter, frontend request client, React UI and both entrypoints had zero Vitest line coverage. The existing Playwright suites exercise the application independently; their execution is not merged into this metric.

The 3B.16E extension added eleven real HTTP integration cases covering health, CRUD, exact HTTP filters, atomic validation errors, malformed/oversized bodies, missing routes/IDs and redacted unexpected errors. Add twelve frontend client executions covering empty and encoded filters, POST/PATCH/DELETE construction, error details and fallback, network rejection and cancellation. Tests exercise observable contracts with deterministic data; fetch is mocked only in client unit tests and restored after each case. Deliberate overlap with API/E2E is scoped to the adapter boundaries. No new dependency or application behavior change; the frontend client uses a NodeNext-compatible type-only import.

The 3B.16E baseline reached 56.19% Vitest line coverage. Twelve component executions now cover loading, search races, rejected writes, validation, editing and deletion. React Testing Library exercises Radix Dialog in jsdom. Playwright checks keyboard focus and modal behavior in real browsers.

Phase 4.02E sets a global V8 minimum of 95% independently for lines, statements, functions and branches. The qualifying local run 20261219T233040Z-b6f74a88 measured 99.23% lines, 99.00% statements, 100% functions and 99.01% branches before this increase. Preserve the existing source globs and zero-coverage files. Review threshold changes alongside risk and measured results.

### Phase 4.02E coverage extension

The extension adds 30 Vitest cases. Nine backend entry tests replace the HTTP listener to verify loopback binding, port boundaries, invalid configuration and error handling without opening a fixed port. Two jsdom tests check React root selection and missing-root failure with the renderer mocked. The HTTP adapter tests still use real ephemeral loopback servers.

Six service cases cover explicit priorities, clock rollback, generated identifiers and ordering. Four HTTP cases check duplicate parameters, immutable updates and failed write/delete recovery. Seven task UI cases cover obsolete failures, partial edits, selection loss, draft retention, valid length limits and filtered guidance. Two drawer cases exercise narrow-mode changes and missing focus targets. Inspect the V8 summary for both startup files and remaining branches. Keep all source files included.

## 8. Evidence, reporting and gates

Configured: separate Playwright API, browser and advanced HTML/JUnit reports, browser failure traces/screenshots, Vitest JUnit and optional V8 text/HTML/LCOV/JSON-summary coverage. Coverage includes application TS/TSX source including untested files; it measures Vitest execution only, not API/browser test coverage. The local evidence runner captures one run of each gate and its exit code, logs, commit/dirty status, lockfile digest, runtime/tool versions and JUnit results in a unique ignored run directory. Missing or invalid expected reports fail evidence acceptance. Inspect/redact raw artifacts before sharing. CI uploads available run-specific evidence on completion (including test failure, excluding cancellation), with 14-day retention and hidden files excluded. See [CI guide](CI.md). Report flaky tests and diagnose rather than suppress them.

Documentation gate: `python3 scripts/check_docs.py` checks structure and traceability; semantic review remains mandatory. Reserve `--baseline` for the historical 3B.02 snapshot.

Entry: approved relevant requirements and decisions, implemented test target, verified dependencies, deterministic setup and reachable environment. Exit for initial release: in-scope criteria mapped to actual tests or review evidence; lint/typecheck/build pass; unit/integration/API and supported Chromium E2E pass; 3B.16C additionally requires both Firefox and WebKit regression jobs to pass; no unresolved blocking defects or high/critical dependency findings without documented human exception. Vitest and Playwright API are included in the local validation gate; Run `npm run test:browser` and `npm run test:advanced` separately for the Chromium regression and advanced suites; the CI workflow runs the full evidence suite and verifies clean commit identity; hosted acceptance requires the actual run. Execution results require actual run evidence.

Run `npm audit` from first dependency installation, review all findings and installation scripts, retain lockfile; audit is a point-in-time check. Review residual risk before release. Performance benchmarking and broader observability are deferred. See [AGENTS.md](../AGENTS.md) for approval and reporting policy.

## Release Readiness Board

The [verification matrix](TRACEABILITY-MATRIX.md#release-readiness-board) distinguishes implemented checks from remaining objectives. The [board rehearsal](BOARD.md) covers PostgreSQL, authenticated HTTP and React. The [release runner](../tests/release/README.md) repeats that journey and adds Postman, mobile, k6 and Grafana checks. The original Task Manager suites run separately. Treat the cases below as verification objectives and confirm their implementation in the matrix.

### What must fail

- Unit tests cover every policy outcome, including an empty checklist and a filtered-out blocker. A controlled rule inversion must break the appropriate test.
- Board component tests use Vitest, jsdom and controlled responses to exercise stale queries, logout and failed writes. Exercise the real HTTP boundary separately.
- The local runner uses disposable PostgreSQL clusters on rootless Podman. The dispatch-only workflow checks the fixture separately. Keep independent databases for parallel runs and never truncate shared state.
- Use two database clients with explicit synchronization for both commit orders. Inject an audit write failure and check the record, version and history after rollback.
- The Playwright API suite targets the Task Manager. The board HTTP rehearsal exercises sessions, CSRF, role denial and conditional writes. Compare the Postman workflow with OpenAPI and run it against a fresh seed. Never upload real cookies or session data.
- The browser journey confirms the mobile reopen before the reviewer submits a stale approval. It checks one PUT, a refreshed status and a disabled approval action. HTTP and database probes separately check preconditions and persisted effects.
- Keep Chromium, Firefox, WebKit and widths 320, 768 and 1280. Add touch and rotation in mobile projects. Record physical Android and iOS checks separately. Review keyboard navigation and screen reader behavior manually. Pin visual baselines to deterministic fonts, data and browser environments.

### Coverage and release acceptance

The evidence runner applies 95% floors globally and separately to both applications. Include entry points and locally maintained UI components. Vitest V8 coverage excludes Playwright, Postman and Python execution.

| Milestone | Lines | Statements | Functions | Branches |
| --- | --- | --- | --- | --- |
| Current global minimum | 95% | 95% | 95% | 95% |
| Backend and frontend, each | 95% | 95% | 95% | 95% |

Raise thresholds only after measured evidence. Never lower a stronger gate. Require 100% branch coverage for access, decisions, defects and readiness. Reject missing reports, absent packages and unexpected skips. Rehearse a below-floor failure. Review uncovered risks even on a passing run.

Run core verification on PRs. Schedule heavier repetitions and performance tests on a controlled host. Review k6 measurements before choosing budgets. Require release evidence tied to the same clean commit and lockfile, including independent reports for each engine, mobile, accessibility, contract, Postman, security, reliability and manual gaps. Redact artifacts before publication.

## Storybook browser checks

Five Vitest integration tests render the actual story arguments. See [Storybook checks](STORYBOOK.md) for the separate 36-case Chromium suite and its scope.
