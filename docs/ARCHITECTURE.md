# Sparkcube Task Manager — architecture

Status: accepted design baseline; application not implemented. Decisions and API contract: [Requirements](REQUIREMENTS.md). Test execution rules: [Test strategy](TEST-STRATEGY.md).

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
- API: planned same-origin relative `/api` requests through Vite's development proxy; configure loopback host/ports explicitly in implementation. If cross-origin access is needed, approve a narrow policy. No production deployment or authentication at this stage.

## 2. Repository boundaries (target)

| Path | Responsibility |
| --- | --- |
| `apps/frontend/` | React/Vite workspace and UI source |
| `apps/backend/` | Express workspace, service, repository and validation |
| `tests/unit/` | Vitest isolated logic/component tests |
| `tests/integration/` | Vitest service/repository and application-boundary tests |
| `tests/api/` | Playwright HTTP API contract tests |
| `tests/e2e/` | Playwright browser journeys, Page Objects and fixtures |
| `docs/` | Requirements, architecture, strategy and traceability |
| `scripts/check_docs.py` | Existing standard-library documentation checker; no application dependency |
| `.github/workflows/` | GitHub Actions CI |
| `package.json`, `package-lock.json` | Root npm workspaces, tooling and lockfile |
| `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.*` | Planned configuration; actual filenames finalized at implementation |

Only documentation, ignore files and the documentation checker exist in this baseline. Create source/config/test directories when required. One npm lockfile; no pnpm config, no extra workspace or speculative abstraction. Root scripts coordinate app workspaces and test runners; avoid test discovery overlap between Vitest and Playwright.

## 3. Development and execution

Reference environment: Node.js 26.15.0 / npm 11.21.3, Fedora workstation. Verify runtime support, package metadata and browser dependencies before installation. Fedora native browser compatibility is not yet demonstrated; validate Chromium first, then consider a supported Linux CI/container environment if necessary.

Proposed root scripts, not runnable yet:

| Script | Purpose |
| --- | --- |
| `dev` | Start frontend and backend |
| `build` | Build both workspaces |
| `lint`, `format:check`, `typecheck` | Static quality checks |
| `test:unit`, `test:integration` | Non-interactive Vitest suites |
| `test:api`, `test:e2e` | Separate Playwright projects/suites |
| `validate` | Run applicable quality gates after configuration |

Use a committed root lockfile and `npm ci` after foundation setup. Exact versions, scripts, ports and runner images must be verified, not invented. The application and all tests must run without Cline/Ollama. Local AI is an optional development layer; it is not a security boundary or an offline guarantee.

## 4. Isolation and CI

Vitest creates fresh repository/service instances per test. API and E2E suites use controlled backend state; see [Test strategy](TEST-STRATEGY.md#3-test-isolation-and-data). Shared in-memory backend tests run with one worker and no concurrent suites sharing that instance. Later, each worker can use a separate backend/port or equivalent isolation. No production-accessible reset route.

GitHub Actions is planned to execute checkout, verified Node/npm setup, `npm ci`, lint/format check, typecheck, build, audit, unit/integration, API and Chromium E2E. Separate jobs need their own app processes, ports, dependencies and browser setup; share artifacts, not mutable app state. Select maintained actions and verified versions at CI implementation. Upload test evidence even on failure. No workflow exists yet.

## 5. Deferred architecture

PostgreSQL: evaluate migration tooling, connection lifecycle and isolated database fixtures when D-010 is revisited. Later: Podman, k6/Grafana (D-009), expanded browser matrix, advanced accessibility, authentication. No numeric performance targets or coverage thresholds before measurement and approval. The accepted initial API and domain decisions are in the requirements decision register. Resolve only unspecified implementation details when needed; do not duplicate the contract here.
