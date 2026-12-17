# Sparkcube Task Manager — architecture

Status: accepted design baseline; 3B.10 passed all nine local evidence gates and 80/80 tests; 3B.11 first hosted workflow passed all nine gates and 80/80 tests at commit 430964e. Decisions and API contract: [Requirements](REQUIREMENTS.md). Test execution rules: [Test strategy](TEST-STRATEGY.md).

## 1. System boundaries

```mermaid
flowchart LR
    UI[React + Vite frontend] -->|HTTP JSON| API[Express API]
    API --> S[Task service and validation]
    S --> R[Task repository interface]
    R --> M[In-memory implementation]
    R -. later .-> DB[(PostgreSQL)]
    E[Playwright E2E] --> UI
    A[Playwright API] --> API
    V[Vitest unit/integration] --> S
```

- Frontend: simple React SPA, built-in hooks, native fetch preferred; render accessible forms, task list, filters and states. No additional routing/state/styling dependency unless justified and approved.
- Backend: Express routes, input validation, task service and repository interface; central error handling. Server-owned IDs and timestamps. Use RFC 9457 errors per contract.
- Repository: fresh in-memory instance for initial local runs; data is lost on restart. Design the smallest interface needed by CRUD; PostgreSQL replacement is a later milestone, not an implemented feature.
- API: same-origin relative `/api` requests through Vite's development/preview proxy; frontend 127.0.0.1:43100 (preview 43102), backend 127.0.0.1:43101. These dedicated development defaults avoid the observed port 3001 conflict; any `PORT` override must match in both processes. If cross-origin access is needed, approve a narrow policy. No production deployment or authentication at this stage.

Implementation details for this local lab: JavaScript string length (UTF-16 code units) is used for title and description limits; UUID input is checked for canonical hexadecimal group syntax and normalized to lowercase. PATCH checks the resource ID/existence before field validation (JSON parsing occurs first); update timestamps advance at least one millisecond. JSON bodies are limited to 16 KiB, with invalid requests mapped to HTTP 400. Each `createApp()` call creates a fresh repository by default; tests may inject a service and deterministic clock/ID generator. No test-only HTTP routes.

## 2. Repository boundaries (target)

| Path | Responsibility |
| --- | --- |
| `apps/frontend/` | React/Vite workspace and UI source |
| `apps/backend/` | Express workspace, service, repository and validation |
| `tests/unit/` | Vitest isolated logic and frontend request client tests |
| `tests/integration/` | Vitest service/repository and real loopback Express HTTP adapter tests |
| `tests/api/` | Playwright HTTP API contract tests |
| `tests/e2e/` | Playwright browser journeys, Page Objects and fixtures; advanced specs under `advanced/` |
| `docs/` | Requirements, architecture, strategy and traceability |
| `scripts/check_docs.py` | Existing standard-library documentation checker; no application dependency |
| `scripts/run_evidence.py`, `scripts/run_compatibility.py`, `scripts/run_reliability.py` | Local quality, per-engine compatibility and opt-in reliability evidence |
| `.github/workflows/` | GitHub Actions CI |
| `package.json`, `package-lock.json` | Root npm workspaces, tooling and lockfile |
| `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `playwright.browser.config.ts`, `playwright.advanced.config.ts`, `playwright.compatibility.config.ts`, `eslint.config.*` | Tool and test-runner configuration |

Documentation, the checker, workspace foundation and application source exist; Vitest and Playwright API suites exist; Chromium smoke and full initial browser journey sources exist; CI workflow exists; the first hosted execution passed. Create source/config/test directories when required. One npm lockfile; no pnpm config, no extra workspace or speculative abstraction. Root scripts coordinate app workspaces and test runners; avoid test discovery overlap between Vitest and Playwright.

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
| `evidence` | Run all local gates, collect separate reports and a JSON manifest per run |

Use a committed root lockfile and `npm ci` after foundation setup. The foundation pins direct tooling versions; verify the registry metadata and resolved lockfile locally. Application ports and direct dependencies are pinned in the implementation; the CI runner is Ubuntu 24.04. The application and all tests must run without Cline/Ollama. Local AI is an optional development layer; it is not a security boundary or an offline guarantee.

## 4. Isolation and CI

Vitest integration tests create fresh repository/service instances per test; HTTP adapter tests also bind an independent Express server to an ephemeral loopback port and close connections in teardown. Frontend client unit tests stub and restore fetch per case. API tests use a fresh Express application, repository, ephemeral loopback HTTP server and APIRequestContext per test, disposed during fixture teardown. The browser fixture uses a fresh Express application and Vite production-build preview with a test-specific API proxy and ephemeral loopback ports; both servers close during teardown. The E2E suite reuses this controlled lifecycle and a test-scoped TaskPage Page Object; see [Test strategy](TEST-STRATEGY.md#3-test-isolation-and-data). Standard Playwright suites run with one worker; the opt-in reliability check uses two workers with fully independent per-test backends, frontends and ephemeral ports. No concurrent suites share a mutable backend. No production-accessible reset route.

Local reporting uses separate HTML/JUnit destinations for API, baseline browser and advanced browser runs and JUnit plus coverage for Vitest. The Python standard-library evidence runner creates a unique ignored output root, records actual exit codes, and verifies expected report files/counts. The GitHub Actions workflow retains the existing isolated Chromium quality job on Ubuntu 24.04, with locked dependencies, disabled lifecycle scripts and the ten local evidence gates (109 expected executions from 3B.16E). Phase 3B.16C adds separate Firefox and WebKit jobs on the same supported OS, each installing its pinned browser and reusing the 18 baseline browser scenarios, fixtures and build with independent evidence roots. Hosted compatibility passed at 3f20826 (run #7). The separate local reliability runner does not modify the hosted gate. It checks commit identity and clean-tree status, uploads available evidence on failure or success unless cancelled, and uses read-only permissions and full-SHA action pins. See [CI guide](CI.md) for configuration, retention and acceptance. The first hosted run passed; a later commit requires a new run.

## 5. Optional local MCP layer

The [MCP guide](MCP.md) prepares a separately installed STDIO Playwright MCP server for explicit, human-approved local browser inspection at the lab frontend. It is not a runtime dependency, repository npm dependency or CI service. The browser uses a clean isolated context; the client remains on local Ollama. It does not replace the isolated Playwright Test fixtures or establish an OS or network sandbox.

## 6. Deferred architecture

PostgreSQL: evaluate migration tooling, connection lifecycle and isolated database fixtures when D-010 is revisited. Later: Podman, k6/Grafana (D-009), further browser/device coverage beyond the 3B.16C engine matrix, further manual accessibility review, authentication. No numeric performance targets or coverage thresholds before measurement and approval. The accepted initial API and domain decisions are in the requirements decision register. Resolve only unspecified implementation details when needed; do not duplicate the contract here.
