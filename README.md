# Sparkcube Playwright Lab

A professional SDET portfolio by [Sparkcube Labs](https://github.com/sparkcubelabs), built around an independently executable application under test: **Sparkcube Task Manager**. The focus is reproducible quality engineering, not feature-heavy application development.

## Current status

**Phase 3B.16E — targeted Vitest coverage expansion prepared; execution pending.** On December 17, 2026, Phase 3B.16D passed all 171 local reliability executions and the seven reliability command gates; hosted run #8 passed 122/122 across three jobs for commit 5c3a6ac. The local reliability runner reported PASS. Downloaded manifests and CI artifact inspection remain separate.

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

See the specifications for details. PostgreSQL, Podman, k6, Grafana and authentication are later milestones. Automated accessibility and responsive tests are introduced in 3B.16A/B. No production service or third-party test target is needed.

## Documentation

| File | Authority |
| --- | --- |
| [Requirements](docs/REQUIREMENTS.md) | Scope, acceptance criteria, API contract and decisions |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries, workspace layout and CI design |
| [Test strategy](docs/TEST-STRATEGY.md) | Risk, test isolation, test layers and quality gates |
| [Traceability matrix](docs/TRACEABILITY-MATRIX.md) | Planned tests and requirement coverage |
| [CI guide](docs/CI.md) | Hosted workflow, artifact retention and acceptance |
| [Agent instructions](AGENTS.md) | Shared engineering rules, approvals and reporting |
| [AI workflow](docs/AI-WORKFLOW.md) | Client adapters, bounded prompts and read-only rule acceptance |
| [AI skills](docs/AI-SKILLS.md) | Nine focused, reusable agent workflows and combined acceptance smoke |
| [Independent review](docs/AI-REVIEW.md) | Separate reviewer context, calibration, findings and human decision |
| [Local MCP](docs/MCP.md) | Optional isolated browser inspection and explicit tool approvals |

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

## Advanced browser testing (Chromium)

```bash
npm run test:advanced
```

This separate suite adds three full-page axe scans (settled empty state, populated state, deletion confirmation) and three task journeys at 320×800, 768×1024 and 1280×720 CSS-pixel viewports. It uses the same isolated real API and frontend fixtures, one worker and zero retries. The original 18-case browser suite excludes the advanced directory. Axe checks selected WCAG A/AA rule tags and attaches JSON results, including incomplete checks requiring manual review; passing scans are not proof of WCAG conformance. Viewport simulation is not physical device testing. See [Test strategy](docs/TEST-STRATEGY.md#5-browser-and-accessibility-coverage).

## Browser compatibility (Firefox and WebKit)

Phase 3B.16C schedules the same 18 baseline browser scenarios once on each of Playwright's pinned Firefox and WebKit engines, in independent Ubuntu CI jobs. Each uses one worker, zero retries and fresh test-scoped fixtures. The existing Chromium and advanced gates remain unchanged; advanced axe and viewport checks remain Chromium-only. No new npm dependencies or traceability IDs are needed.

On a supported test runner with the matching browsers installed, use:

```bash
npm run test:compatibility -- firefox
npm run test:compatibility -- webkit
```

Each command builds the frontend and writes a separate manifest, logs, JUnit and HTML report under `test-results/compatibility/<browser>/<run-id>/`. The two additional browsers are installed by their respective hosted Ubuntu jobs. Do not run Ubuntu-specific `playwright install --with-deps` on Fedora. The regular local `npm run evidence` remains Chromium-only (109 expected executions from 3B.16E). WebKit is not a branded Safari or physical-device certification. See the [CI guide](docs/CI.md).

## Test reliability and isolation

After committing the reviewed changes, run from a clean checkout with the existing Chromium installation:

```bash
npm run test:reliability
```

This opt-in NFR-002 check builds the frontend once, repeats all 27 API, 18 baseline Chromium and 6 advanced Chromium cases three times (153 executions) with two workers and full parallelism, then runs the three baseline E2E spec files separately in reverse alphabetical order (18 additional executions). Each test uses its own backend and, where needed, frontend and browser context. Zero retries; no shared development server. Expected total: 171 additional executions across six test commands, plus the build. The runner records per-check command, exit code, JUnit counts and HTML in a unique ignored `test-results/reliability/<run-id>/` directory. Missing reports, wrong counts, dirty checkout or any failure prevent PASS. A green run is bounded repeatability evidence, not proof that tests can never flake. This is separate from standard local/hosted quality evidence and not a performance benchmark.

## Targeted test coverage improvement (3B.16E)

At the 3B.16D baseline, Vitest-only line coverage was 37.14% overall, 64.81% for backend source and 7.84% for frontend source. The V8 report showed zero for the Express adapter (`app.ts`) and frontend request client (`api.ts`). The 23 additional Vitest executions target those gaps: real loopback HTTP integration tests for routing, CRUD, filter and problem response behavior, and isolated frontend client tests for request construction, non-2xx errors, transport failure and cancellation. The existing browser suites still test the real UI separately.

```bash
npm run test:coverage
```

The V8 include scope is unchanged: all application TypeScript/TSX source, including the React UI and entrypoints. The evidence runner preserves the original total and records per-file metrics, checking the source inventory and that both targeted modules have covered lines. Compare the actual percentage with the 37.14% baseline and review uncovered branches in the HTML report; there is no new percentage threshold or coverage exclusion. Vitest coverage does not include execution by Playwright, and passing coverage does not prove correctness.

## Reports and execution evidence

```bash
npm run test:coverage
npm run evidence
```

Individual test commands write the latest reports to `test-results/reports/`: Vitest JUnit and (with `test:coverage`) V8 coverage, plus separate Playwright API/browser/advanced HTML and JUnit reports. Subsequent individual runs can replace these reports; a filtered test run is not full-suite evidence. Coverage measures only execution by Vitest across the application source, not Playwright execution. No coverage percentage threshold is imposed before review.

`npm run evidence` executes the documentation, typecheck, lint, formatting, build, Vitest with coverage, API, browser, advanced and audit gates once in a new `test-results/evidence/<run-id>/` directory. It records Git commit/dirty status, lockfile SHA-256, runtime and runner versions, per-command exit codes and durations, test counts from JUnit, coverage summary and raw logs. It returns nonzero on any failed gate or missing/invalid required report. The expected suite sizes from 3B.16E are 58 Vitest, 27 API, 18 baseline browser and 6 advanced browser executions (109 total); actual results require evidence. Run from a clean tree for commit-specific evidence. Evidence is not a substitute for semantic review. A dirty-tree run is explicitly identified and does not attest to the commit alone.

Open individual Playwright HTML reports with `npm exec --offline -- playwright show-report test-results/reports/api/html` (or `test-results/reports/browser/html`). For a full evidence run, substitute its reported run directory for `test-results`. Coverage HTML is under `reports/vitest/coverage/index.html`. Browser failure traces and screenshots are retained under `browser/` in the corresponding output root. All outputs are ignored by Git; inspect/redact before sharing, since raw logs and traces can contain local paths or sensitive data. The hosted workflow uploads the run-specific evidence with 14-day retention; see the [CI guide](docs/CI.md).

## Continuous integration

The [Quality gates](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml) workflow runs on main pushes, pull requests targeting main, and manual dispatch. It uses a GitHub-hosted Ubuntu 24.04 runner, the locked npm dependencies and the same evidence command as local development. No Ollama, Cline, credentials beyond the read-only workflow token, or prestarted application is needed. See [CI guide](docs/CI.md) for the acceptance procedure and limitations. The first eight hosted runs passed. Run #8 passed 122 executions (86 + 18 + 18); from 3B.16E the expected hosted total is 145 (109 + 18 + 18), including repeated regression scenarios across browser engines. The opt-in 3B.16D reliability run remains local and does not change this CI workflow. Later commits require their own evidence. The workflow uploaded the evidence archive; independent inspection of its downloaded contents remains separate from the CI result.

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
| 3B.09 E2E tests and Page Objects | Complete: 18/18 browser tests passed |
| 3B.10 Reporting and evidence | Complete: nine local gates and 80/80 tests passed |
| 3B.11 CI | Complete: first hosted run passed, evidence uploaded |
| 3B.12 AI engineering rules | CI passed at f787477; exact smoke observations pending |
| 3B.13 Reusable agent skills | CI passed at 708bd8a; discovery and behavioral confirmation pending |
| 3B.14 Independent review | CI passed at d49873e; substantive reviewer response received, human confirmation pending |
| 3B.15 MCP integration | CI passed at e059168; local smoke reported PASS; human confirmation of approvals separate |
| 3B.16A/B Accessibility and responsive testing | Local advanced 6/6; hosted 86/86 at 0c0acb0 |
| 3B.16C Firefox and WebKit compatibility | Hosted 122/122 across three jobs at 3f20826 |
| 3B.16D Reliability and isolation | Local 171/171; hosted 122/122 at 5c3a6ac |
| 3B.16E Coverage improvement | 23 Vitest executions added; validation pending |
| 3B.16F Final evidence | Planned |
| 3B.17 Portfolio release | Planned |

## Engineering and privacy

AI tools are optional, not build or runtime dependencies. Local inference does not ensure network isolation; agent instructions and ignore rules are not OS sandboxing. Use synthetic data, human approvals and actual validation evidence. Do not commit credentials or employer material. Dependency audit results are point-in-time findings, not a guarantee of security.
