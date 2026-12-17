# Sparkcube Playwright Lab

[![Quality gates](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml/badge.svg)](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml) [MIT license](LICENSE)

[Quality gates](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml) · [Test strategy](docs/TEST-STRATEGY.md) · [Traceability](docs/TRACEABILITY-MATRIX.md) · [Release checklist](docs/RELEASE.md)

**What happens when a slow search finishes after a newer one?** The Task Manager must keep the latest results. A [component test](tests/integration/task-manager.test.ts) resolves the requests out of order and checks both cancellation and the final screen. [HTTP tests](tests/api/contract.spec.ts) verify query semantics against Express. [Browser tests](tests/e2e/tasks.spec.ts) exercise the real search control across three engines.

This SDET portfolio from [Sparkcube Labs](https://github.com/sparkcubelabs) pairs a React and TypeScript application with its own API, test fixtures and CI evidence. The in-memory store gives each test a fresh starting point. No external account, database or AI service is required.

![Task Manager with the create form, status filter, task statistics and two sample tasks](docs/images/task-manager.png)

## Verified engineering baseline

[CI run #10](https://github.com/sparkcubelabs/playwright-lab/actions/runs/50093716925) on December 17, 2026 passed 157/157 hosted executions at commit `81db360`, with 92.45% Vitest line coverage and zero reported audit vulnerabilities. A separate local reliability run passed 171/171 executions on the same baseline. These are historical results for that commit; subsequent changes require fresh evidence.

## Run the project

Use Node.js 26.15.0, npm 11.21.3 and Python 3. Run these commands from the repository root. The first check needs no browser installation.

```bash
npm ci --ignore-scripts --engine-strict --strict-peer-deps
npm run validate
```

For the complete local quality run, install the pinned Chromium build and its host prerequisites. Use a supported Linux runner if native libraries are unavailable on Fedora.

```bash
npm run browser:install
npm run evidence
```

The runner builds both workspaces and writes a manifest, logs, JUnit XML, HTML reports and V8 coverage under `test-results/evidence/<run-id>/`. Start with the failed gate in the manifest, then inspect its log and report. [CI guide](docs/CI.md)

For a manual demo, run `npm run dev:api` and `npm run dev:web` in separate terminals. Open [Task Manager](http://127.0.0.1:43100) and check [API health](http://127.0.0.1:43101/api/health). Create two tasks, mark one done, then filter by status and check the totals. Reloading preserves data until the API restarts.

## What the pipeline checks

| Layer | Expected executions | Example risk |
| --- | ---: | --- |
| Vitest unit, integration and React | 70 | Invalid writes, stale responses, duplicate submissions |
| Playwright API | 27 | Incorrect status codes, partial updates, leaked error details |
| Chromium baseline | 18 | A successful UI action loses data on reload |
| Chromium advanced | 6 | Accessibility violations and overflow at 320, 768 and 1280 pixels |
| Firefox and WebKit | 18 each | Browser-specific failures in the same 18 baseline scenarios |

The main job expects **121 executions**. The two compatibility jobs bring the total to **157**. Repeating scenarios across engines increases the execution count without adding new test cases. The separate [reliability check](scripts/run_reliability.py) repeats runs in parallel and changes spec order.

## Explore the implementation

- [Domain rules](apps/backend/src/domain.ts) validate changes before persistence. [HTTP integration tests](tests/integration/http-app.test.ts) exercise the application boundary.
- [Browser fixtures](tests/e2e/fixtures.ts) start isolated servers on ephemeral loopback ports. [Page objects](tests/e2e/task-page.ts) centralize interactions.
- [Accessibility tests](tests/e2e/advanced/accessibility.spec.ts) scan three UI states. [Responsive tests](tests/e2e/advanced/responsive.spec.ts) exercise a task lifecycle at three viewport widths. Manual accessibility and real-device review remain separate.
- [Coverage configuration](vitest.config.ts) includes application TS and TSX files, including unexecuted entry points. Playwright runs contribute no V8 coverage here.

Use `npm run test:components` for focused UI feedback or `npm run test:coverage` for the whole Vitest suite. Run `npm run test:api`, `npm run test:browser` and `npm run test:advanced` for individual Playwright layers.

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

## License

Original project code and documentation are available under the [MIT license](LICENSE). Third-party dependencies retain their respective licenses. The three npm packages remain private to prevent accidental registry publication.
