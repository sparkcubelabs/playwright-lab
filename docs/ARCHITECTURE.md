# Sparkcube Playwright Lab — architecture

The opening sections cover the v1 Task Manager. Jump to the [Release Readiness Board](#release-readiness-board) for v2.0.0 or see the [roadmap](ROADMAP-v2.md) for the original plan.

The application, browser fixtures and evidence runners share a repository. Each test instance owns its data and lifecycle.

## 1. System boundaries

```mermaid
flowchart LR
    UI[React + Vite frontend] -->|HTTP JSON| API[Express API]
    API --> S[Task service and validation]
    S --> R[Task repository interface]
    R --> M[In-memory implementation]
    E[Playwright E2E] --> UI
    A[Playwright API] --> API
    V[Vitest unit/integration] --> S
```

- Frontend: simple React SPA, built-in hooks, native fetch preferred; render accessible forms, task list, filters and states. No additional routing/state/styling dependency unless justified and approved.
- Backend: Express routes, input validation, task service and repository interface; central error handling. Server-owned IDs and timestamps. Use RFC 9457 errors per contract.
- The Task Manager stores tasks in memory and loses them on restart. The board uses a separate PostgreSQL adapter.
- API: same-origin relative `/api` requests through Vite's development/preview proxy; frontend 127.0.0.1:43100 (preview 43102), backend 127.0.0.1:43101. These dedicated development defaults avoid the observed port 3001 conflict; any `PORT` override must match in both processes. If cross-origin access is needed, approve a narrow policy. No production deployment or authentication at this stage.

Implementation details for this local lab: JavaScript string length (UTF-16 code units) is used for title and description limits; UUID input is checked for canonical hexadecimal group syntax and normalized to lowercase. PATCH checks the resource ID/existence before field validation (JSON parsing occurs first); update timestamps advance at least one millisecond. JSON bodies are limited to 16 KiB, with invalid requests mapped to HTTP 400. Each `createApp()` call creates a fresh repository by default; tests may inject a service and deterministic clock/ID generator. No test-only HTTP routes.

## 2. Repository boundaries

| Path | Responsibility |
| --- | --- |
| `apps/frontend/` | React/Vite workspace and UI source |
| `apps/backend/` | Express workspace, service, repository and validation |
| `tests/unit/` | Vitest isolated logic and frontend request client tests |
| `tests/integration/` | Vitest service/repository and real loopback Express HTTP adapter tests |
| `tests/api/` | Playwright HTTP API contract tests |
| `tests/e2e/` | Playwright browser journeys, Page Objects and fixtures; advanced specs under `advanced/` |
| `contracts/v2/` | OpenAPI, strict requests, local Swagger preview and Postman examples |
| `tests/migrations/` | Migration runner tests, schema probes and adapter checks |
| `tests/board-lab/` | Disposable PostgreSQL fixtures and live application rehearsal |
| `tests/release/` | Operational tests, candidate verification and hosted comparison |
| `tests/storybook/` | Chromium component states, accessibility and build budgets |
| `docs/` | Requirements, architecture, strategy and traceability |
| `scripts/check_docs.py` | Existing standard-library documentation checker; no application dependency |
| `scripts/run_evidence.py`, `scripts/run_compatibility.py`, `scripts/run_reliability.py` | Local quality, per-engine compatibility and opt-in reliability evidence |
| `.github/workflows/` | GitHub Actions CI |
| `package.json`, `package-lock.json` | Root npm workspaces, tooling and lockfile |
| `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `playwright.browser.config.ts`, `playwright.advanced.config.ts`, `playwright.compatibility.config.ts`, `eslint.config.*` | Tool and test-runner configuration |

The root npm scripts coordinate both workspaces under one lockfile. Vitest and Playwright discover separate suites. Run Node and Python checks through their documented commands.

## 3. Development and execution

Reference environment: Node.js 26.15.0 / npm 11.21.3, Fedora workstation. Verify runtime support, package metadata and browser dependencies before installation. The pinned Chromium fallback build passed a native smoke test on the reference Fedora workstation; Fedora remains outside official Playwright OS support. Use a supported Linux CI/container environment when necessary.

Root scripts (require successful dependency installation):

| Script | Purpose |
| --- | --- |
| `dev:api`, `dev:web` | Start backend and frontend in separate terminals |
| `build` | Build both workspaces |
| `lint`, `format:check`, `typecheck` | Static quality checks |
| `test`, `test:unit`, `test:integration` | Non-interactive Vitest suites |
| `test:api` | Playwright API suite (browserless) |
| `browser:install` | Install the pinned Playwright Chromium browser |
| `test:browser` | Build frontend and run separate Chromium smoke and E2E suite |
| `test:advanced` | Build frontend and run Chromium axe/viewport checks separately |
| `test:compatibility -- firefox`, `test:compatibility -- webkit` | Build frontend and run 18 baseline scenarios on one installed additional engine |
| `test:reliability` | On a clean checkout, repeat Playwright suites and reverse baseline spec file groups (separate local evidence) |
| `docs:check` | Validate documentation structure and traceability |
| `validate` | Run documentation, typecheck, lint, format checks, Vitest and API tests |
| `test:coverage` | Vitest with V8 coverage of application sources |
| `evidence` | Run eleven standard gates and collect a manifest and reports per run |

Use `npm ci --ignore-scripts --engine-strict --strict-peer-deps` with the committed root lockfile. The foundation pins direct tooling versions; verify the registry metadata and resolved lockfile locally. Application ports and direct dependencies are pinned in the implementation; the CI runner is Ubuntu 24.04. The application and all tests must run without Cline/Ollama. Local AI is an optional development layer; it is not a security boundary or an offline guarantee.

## 4. Isolation and CI

Vitest integration tests create fresh repository/service instances per test; HTTP adapter tests also bind an independent Express server to an ephemeral loopback port and close connections in teardown. Frontend client unit tests stub and restore fetch per case. API tests use a fresh Express application, repository, ephemeral loopback HTTP server and APIRequestContext per test, disposed during fixture teardown. The browser fixture uses a fresh Express application and Vite production-build preview with a test-specific API proxy and ephemeral loopback ports; both servers close during teardown. The E2E suite reuses this controlled lifecycle and a test-scoped TaskPage Page Object; see [Test strategy](TEST-STRATEGY.md#3-test-isolation-and-data). Standard Playwright suites run with one worker; the opt-in reliability check uses two workers with fully independent per-test backends, frontends and ephemeral ports. No concurrent suites share a mutable backend. No production-accessible reset route.

Component tests mount the React UI in jsdom and mock only the API client boundary. Real HTTP integration tests exercise Express. Browser fixtures connect the production frontend build to a fresh backend. Vitest measures all application TS/TSX, including startup files. The [CI guide](CI.md) describes the eleven standard gates, two compatibility jobs and separate local reliability run.

## 5. Optional local MCP layer

The [MCP guide](MCP.md) prepares a separately installed STDIO Playwright MCP server for explicit, human-approved local browser inspection at the lab frontend. It is not a runtime dependency, repository npm dependency or CI service. The browser uses a clean isolated context; the client remains on local Ollama. It does not replace the isolated Playwright Test fixtures or establish an OS or network sandbox.

## 6. Storage and performance

D-010 selects [PostgreSQL tooling](MIGRATIONS.md) for the board. Neither server runs migrations at startup. See [test strategy](TEST-STRATEGY.md) for coverage thresholds and [release qualification](../tests/release/README.md) for the scope of performance measurements.

## Release Readiness Board

The board is a separate application in the same npm workspaces. [Requirements](REQUIREMENTS.md#release-readiness-board) define roles and API behavior. The [board guide](BOARD.md) covers the lab runtime.

### UI and component ownership

The [React board](../apps/frontend/src/board/Board.tsx) uses hooks, browser requests and [URL filters](../apps/frontend/src/board/filters.ts). Changing projects clears the previous filters. The server calculates readiness. The [decision client](../apps/frontend/src/board/decision-client.ts) sends the current ETag and CSRF proof, then refreshes stale or uncertain results without automatically resubmitting a write.

The board shares the theme picker and uses its own [styles](../apps/frontend/src/board/board.css). Vite builds a separate entry under `apps/frontend/dist/board`. [Storybook](STORYBOOK.md) exercises isolated component states. The application rehearsal covers the connected board.

### Backend and data model

Express routes validate input with Zod, call an application service and translate typed errors. Pure TypeScript policies decide permissions and readiness. Supply dependencies explicitly. Keep SQL inside PostgreSQL adapters using pg and versioned migrations. Use a single checked-out client for the whole transaction.

| Relation | Invariant |
| --- | --- |
| users, projects, memberships | One role per user and project |
| candidates | Unique project and build, evidence revision and decision version |
| required checks | Unique check key per candidate, independent template snapshot |
| defects | Candidate-scoped state, claim, severity, blocking flag and fix reference |
| decisions | At most one active approval per candidate, bound to evidence revision |
| audit events | Append-only business history ordered by timestamp and event ID |
| sessions | Expiring server-side state, separate from audit records |

Use foreign keys and enforce project ownership on child references. For every evidence or decision write, lock the parent candidate first. Recheck access, validator and state inside the transaction. Apply the operation, update versions, invalidate outdated approval where necessary and append history before commit. Roll back on any error. If reopening commits first, the earlier reviewer gets 412. If approval commits first, reopening removes it from the active state. Read status and reasons from a consistent database snapshot.

### Operational boundaries

The [Express service](../apps/backend/src/board/server.ts) serves the board and API from one loopback origin. It checks Host and any supplied Origin, validates JSON bodies and applies security headers. [Authentication](../apps/backend/src/board/auth.ts) uses scrypt password verification, process-local throttling and PostgreSQL sessions. Session cookies are HttpOnly and SameSite Strict. The HTTPS origin mode also sets Secure and the `__Host-` prefix. Protected writes require the session’s CSRF value.

The [operations runner](../tests/release/operations.mjs) samples reads and writes with k6. The [Grafana check](../tests/release/dashboard.py) verifies two saved latency panels through the API. Continuous scraping, production telemetry and capacity limits are outside this exercise.

The [OpenAPI 3.1 contract](../contracts/v2/openapi.json) describes 14 operations. The [example server](../contracts/v2/README.md) serves local Swagger UI and synthetic responses. The [live collection](../tests/release/collection.mjs) exercises a separate seeded workflow.

## Release persistence adapter

The [board adapter](../apps/backend/src/storage/board.ts) accepts trusted numeric project and actor identifiers and a dedicated local PostgreSQL socket. Callers must authenticate the actor, validate inputs and supply a handler for idle connection errors. Use a single pool per service and await close on shutdown. The v1 service does not construct this adapter.

The lab_app role needs schema usage, membership and template reads, select/insert/update on candidates, candidate_checks, defects and approvals, select/insert on audit_events and usage on their identity sequences. Keep migration ownership separate. The [live fixture](../tests/migrations/board.mjs) grants these privileges only in a disposable cluster. It assumes fixed project memberships. Changing roles concurrently would require additional synchronization.

The adapter locks the parent even for detail and history reads so a multi-query snapshot is consistent with writers following the same protocol. Every write and its audit event use one connection. The adapter closes an active approval before incrementing evidence revision. A repeated check result changes neither history nor revision. Both counters must match on decision writes. Do not retry an uncertain commit automatically.

Phase 4.05C3 exercises both lock orders by queuing the writers behind a held candidate row and observing waiting locks. An audit permission fault exercises rollback. The fixture runs after the independent restore comparison, so the recovery fingerprint describes the C2 seed. The [application rehearsal](../tests/board-lab/application.mjs) then checks the session migration, API and React board. The manually dispatched [board workflow](../.github/workflows/board-lab.yml) runs the separate fixture suite.
