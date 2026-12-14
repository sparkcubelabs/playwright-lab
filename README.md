# Sparkcube Playwright Lab

A professional SDET portfolio by [Sparkcube Labs](https://github.com/sparkcubelabs), built around an independently executable application under test: **Sparkcube Task Manager**. The focus is reproducible quality engineering, not feature-heavy application development.

## Current status

**Phase 3B.09 — E2E test sources prepared; local execution pending.** Phase 3B.08 passed 35/35 Vitest, 27/27 Playwright API and 1/1 Chromium smoke tests on the reference workstation. The new suite adds 17 browser scenarios; reporting and CI remain planned.

## Architecture and quality engineering

| Layer | Planned technology / practice |
| --- | --- |
| Application | React/Vite, Express REST API, in-memory repository |
| Foundation | npm workspaces, strict TypeScript, ESLint, Prettier |
| Unit / integration | Vitest, isolated fixtures, deterministic business rules |
| API | Playwright APIRequestContext, HTTP contracts, negative and boundary cases |
| Browser | Playwright, semantic locators, Page Objects, Chromium first |
| CI / evidence | GitHub Actions, quality gates, HTML/JUnit reports, failure artifacts |
| AI-assisted SDLC | Optional local Cline/Ollama, bounded tasks, evidence-based review |

See the specifications for details. PostgreSQL, Podman, k6, Grafana, additional browsers, authentication and advanced accessibility are later milestones. No production service or third-party test target is needed.

## Documentation

| File | Authority |
| --- | --- |
| [Requirements](docs/REQUIREMENTS.md) | Scope, acceptance criteria, API contract and decisions |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries, workspace layout and CI design |
| [Test strategy](docs/TEST-STRATEGY.md) | Risk, test isolation, test layers and quality gates |
| [Traceability matrix](docs/TRACEABILITY-MATRIX.md) | Planned tests and requirement coverage |
| [Agent instructions](AGENTS.md) | Engineering workflow, approvals and reporting |

## Getting started

```bash
git clone git@github.com:sparkcubelabs/playwright-lab.git
cd playwright-lab
python3 scripts/check_docs.py
```

Prerequisites: Python 3 (standard-library documentation checker), Node.js 26.15.0 and npm 11.21.3. Use the committed root lockfile after local dependency resolution. Review lifecycle scripts before authorizing any execution.

```bash
npm ci --ignore-scripts --engine-strict --strict-peer-deps
npm run validate
npm run build
npm audit
```

Run the backend and frontend in two terminals from the repository root:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

Open <http://127.0.0.1:43100>. API health: <http://127.0.0.1:43101/api/health>. Both servers bind to loopback. Vite proxies `/api` to port 43101. If overriding the API port with `PORT`, set the same value in both server terminals and the smoke-check environment. Stop the servers with Ctrl+C; restarting the backend clears all tasks. Backend development command builds once and starts the server; restart it after source changes. The frontend preview server is available via `npm run preview --workspace @sparkcubelabs/frontend` on port 43102 after building (the backend must also be running).

The documentation checker validates identifiers and traceability, not application correctness. `validate` runs static quality gates, Vitest and Playwright API tests; `build` is separate. Run `npm run test:unit`, `npm run test:integration` or `npm run test:api` independently. API tests start fresh loopback HTTP servers on OS-assigned ports and require no browser download or running app server. No application deployment or external service is required.

## Browser testing (Chromium)

Install the browser for the pinned Playwright version as your regular user:

```bash
npm run browser:install
npm run test:browser
```

The browser command builds the frontend and runs the separate Chromium configuration. It creates fresh Express and Vite preview servers on loopback with ephemeral ports per test. No running development servers, reset endpoint or external target is needed. The browser suite includes the infrastructure smoke test and 17 traceability scenarios, with a small TaskPage Page Object, test-scoped fixtures, real HTTP checks and targeted network interception for loading/error states. Mocked responses verify UI handling, not live API behavior. `npm run validate` remains browser-independent; run both commands for browser acceptance.

Fedora is not an officially supported Playwright Linux distribution. The pinned Chromium fallback build passed the native smoke test on the reference Fedora workstation; this does not establish official support. On other installations, if the browser reports missing system libraries, use a supported Debian/Ubuntu runner or a version-matched Playwright container rather than running Ubuntu-specific dependency installation on Fedora. See [Playwright system requirements](https://playwright.dev/docs/intro#system-requirements).

## Roadmap

| Milestone | State |
| --- | --- |
| 3B.01 Repository initialization | Complete |
| 3B.02 Requirements and decisions | Complete |
| 3B.03 Engineering governance baseline | Complete |
| 3B.04 TypeScript / npm workspace foundation | Complete |
| 3B.05 Task Manager application | Accepted before 3B.06 |
| 3B.06 Vitest unit and integration | Complete: 35/35 tests passed |
| 3B.07 Playwright API tests | Complete: 27/27 tests passed |
| 3B.08 Chromium browser configuration | Complete: 1/1 smoke test passed |
| 3B.09 E2E tests and Page Objects | Source prepared; local validation pending |
| 3B.10–3B.11 Reporting, CI | Planned |
| 3B.12–3B.15 Rules, skills, independent review, MCP | Planned |
| 3B.16–3B.17 Advanced testing and portfolio release | Planned |

## Engineering and privacy

AI tools are optional, not build or runtime dependencies. Local inference does not ensure network isolation; agent instructions and ignore rules are not OS sandboxing. Use synthetic data, human approvals and actual validation evidence. Do not commit credentials or employer material. Dependency audit results are point-in-time findings, not a guarantee of security.
