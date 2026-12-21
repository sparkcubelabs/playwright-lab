# Sparkcube Playwright Lab

**v2.0.0 · Release Readiness Board** — [Board setup](docs/BOARD.md) · [API examples](contracts/v2/README.md) · [Release qualification](tests/release/README.md) · [Roadmap](docs/ROADMAP-v2.md)

The board tracks builds, required checks, blocking defects and approval history. If QA reopens a blocker while a reviewer has the page open, the board rejects the stale approval and shows the updated reasons. The API checks the decision version and evidence revision before saving.

![Sparkcube Labs Release Readiness Board showing mandatory checks, blocking defects and approval history for the Alpha project](docs/images/release-readiness-board-v2.png)

| Choose a workflow | Start here |
| --- | --- |
| Try the in-memory Task Manager | Follow [local setup](#run-the-project), then start the two development servers. |
| Exercise the React board against PostgreSQL | Follow the [disposable rehearsal](docs/BOARD.md). It creates synthetic users and removes the clusters afterward. |
| Explore the 14 HTTP operations | Use the [local Swagger UI and Postman examples](contracts/v2/README.md). The preview serves independent examples. |
| Qualify a clean release commit | Run the [operational suite](tests/release/README.md) and follow the [release checklist](docs/RELEASE.md). |

All three private npm manifests and OpenAPI target 2.0.0. A version number identifies the candidate. Verify publication and tags in [GitHub Releases](https://github.com/sparkcubelabs/playwright-lab/releases).

[![Quality gates](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml/badge.svg)](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml) [MIT license](LICENSE)

[Quality gates](https://github.com/sparkcubelabs/playwright-lab/actions/workflows/quality.yml) · [Test strategy](docs/TEST-STRATEGY.md) · [Traceability](docs/TRACEABILITY-MATRIX.md) · [Release checklist](docs/RELEASE.md)

**What happens when a slow search finishes after a newer one?** The Task Manager must keep the latest results. A [component test](tests/integration/task-manager.test.ts) resolves the requests out of order and checks both cancellation and the final screen. [HTTP tests](tests/api/contract.spec.ts) verify query semantics against Express. [Browser tests](tests/e2e/tasks.spec.ts) exercise the real search control across three engines.

This SDET portfolio from [Sparkcube Labs](https://github.com/sparkcubelabs) pairs a React and TypeScript application with its own API, test fixtures and CI evidence. The Task Manager’s in-memory store gives each test a fresh starting point. This Task Manager example needs no external account, database or AI service.

## Historical Task Manager baseline

[v1.0.0](https://github.com/sparkcubelabs/playwright-lab/releases/tag/v1.0.0) · December 17, 2026 · [CI run #11](https://github.com/sparkcubelabs/playwright-lab/actions/runs/50095578504) · commit `5cb8b6a`

All 157 hosted executions passed with zero failures or skips. Vitest measured 92.45% line coverage. The separate reliability run passed 171/171 executions. Both totals include repeated scenarios. Results apply to the release commit.

## Safe local use

Use synthetic data and trusted loopback services. The Task Manager API is unauthenticated and loses data on restart. The board requires a login and stores data in PostgreSQL. Its disposable rehearsal owns its test data. Review [security boundaries](SECURITY.md) before sharing reports or traces.

[Report a vulnerability](SECURITY.md) · [Contribute](CONTRIBUTING.md) · [Security review](docs/SECURITY-REVIEW.md) · [Changelog](CHANGELOG.md)

## Run the project

Use Node.js 26.15.0, npm 11.21.3 and Python 3. Run these commands from the repository root. The initial checks run without browser binaries. Review the locked dependencies before installing.

```bash
python3 scripts/check_supply_chain.py
npm ci --ignore-scripts --engine-strict --strict-peer-deps
npm run validate
```

For the eleven standard quality gates, install the pinned Chromium build and its host prerequisites. Use a supported Linux runner if native libraries are unavailable on Fedora.

```bash
npm run browser:install
npm run evidence
```

The runner builds both workspaces and writes a manifest, logs, JUnit XML, HTML reports and V8 coverage under `test-results/evidence/<run-id>/`. Start with the failed gate in the manifest, then inspect its log and report. [CI guide](docs/CI.md)

For a manual demo, run `npm run dev:api` and `npm run dev:web` in separate terminals. Open [Task Manager](http://127.0.0.1:43100) and check [API health](http://127.0.0.1:43101/api/health). Create two tasks, mark one done, then filter by status and check the totals. Reloading preserves data until the API restarts.

## Release Readiness Board policies

[Project permissions, defect transitions and readiness](docs/DOMAIN-POLICIES.md) are implemented as isolated TypeScript functions. Run `npm run test:unit` for the unit suite and `python3 scripts/check_policy_mutations.py` for the two deliberate rule inversions. The running Task Manager still uses v1 endpoints.

## Explore component states

Run `npm run storybook` for the loopback component explorer. Run `npm run test:storybook` to build the static site and exercise five synthetic states in Chromium. [Storybook checks](docs/STORYBOOK.md)

## What the pipeline checks

| Layer | Expected executions | Example risk |
| --- | ---: | --- |
| Vitest unit, integration and React | 378 | Invalid writes, stale responses, duplicate submissions |
| Playwright API | 27 | Incorrect status codes, partial updates, leaked error details |
| Chromium baseline | 18 | A successful UI action loses data on reload |
| Chromium advanced | 15 | Accessibility violations and overflow at 320, 768 and 1280 pixels |
| Storybook Chromium | 36 | Missing states, inaccessible forms, layout and theme regressions |
| Firefox and WebKit | 18 each | Browser-specific failures in the same 18 baseline scenarios |

The first four rows account for 438 executions in the standard evidence manifest. Storybook adds 36 for a subtotal of **474**. The two compatibility jobs bring that subtotal to **510**. These figures exclude additional contract, migration and regression tests. Firefox and WebKit repeat the Task Manager baseline. The [reliability run](scripts/run_reliability.py) separately executes 198 cases including repetitions.

The board has its own [live tests](tests/board-lab/application.mjs) and [operational checks](tests/release/operations.mjs). The release runner exercises two independent database rehearsals, emulated touch devices, Postman CLI, k6 and a Grafana dashboard snapshot. See [CI scope](docs/CI.md) for what runs automatically.

## Task Manager navigation and appearance

Use the first Tab stop to skip to the workspace. The sidebar links to the overview, current task form and task list. Below 56rem, Open navigation shows the same links in a drawer. Escape returns focus to the trigger. Selecting a link focuses the destination without resetting drafts or filters. At 70rem the form and list sit side by side.

Choose System, Light or Dark in the header. Tab into the group and use the arrow keys to change the selection. System follows the OS, including changes while the page is open. Explicit choices persist in local browser storage when available. Clearing the preference restores System. Task data still lives in the API process.

The current section follows the URL fragment. Selecting a link and using browser history update the indicator. Task status labels read To do, In progress and Done. Requests and stored data retain the original enum values.

See [design system qualification](docs/DESIGN-QUALIFICATION.md) for the drawer captures and the separate four-image Chromium comparison.

## Explore the implementation

- [Board UI](apps/frontend/src/board/Board.tsx) and [decision client](apps/frontend/src/board/decision-client.ts) handle project filters and stale writes.
- [Board HTTP service](apps/backend/src/board/server.ts) and [PostgreSQL adapter](apps/backend/src/storage/board.ts) enforce access and persist decisions with audit events.
- [Task Manager domain rules](apps/backend/src/domain.ts) validate changes before persistence. [HTTP integration tests](tests/integration/http-app.test.ts) exercise the application boundary.
- [Browser fixtures](tests/e2e/fixtures.ts) start isolated servers on ephemeral loopback ports. [Page objects](tests/e2e/task-page.ts) centralize interactions.
- [Accessibility tests](tests/e2e/advanced/accessibility.spec.ts) scan six UI states. [Responsive tests](tests/e2e/advanced/responsive.spec.ts) exercise a task lifecycle at three viewport widths. Manual accessibility and real-device review remain separate.
- [Coverage configuration](vitest.config.ts) includes application TS and TSX files, including unexecuted entry points. Playwright runs contribute no V8 coverage here.

Use `npm run test:components` for focused UI feedback or `npm run test:coverage` for the whole Vitest suite. Run `npm run test:api`, `npm run test:browser` and `npm run test:advanced` for individual Playwright layers.

## Documentation

| File | Authority |
| --- | --- |
| [Requirements](docs/REQUIREMENTS.md) | Scope, acceptance criteria, API contract and decisions |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries, workspace layout and CI design |
| [Test strategy](docs/TEST-STRATEGY.md) | Risk, test isolation, test layers and quality gates |
| [Traceability matrix](docs/TRACEABILITY-MATRIX.md) | Implemented and planned verification objectives |
| [CI guide](docs/CI.md) | Hosted workflow, artifact retention and acceptance |
| [Board setup](docs/BOARD.md) | Disposable rehearsal and manual prerequisites |
| [Migrations](docs/MIGRATIONS.md) | Database ownership, upgrade and recovery boundaries |
| [Release checklist](docs/RELEASE.md) | Candidate checks, evidence and publication review |
| [Agent instructions](AGENTS.md) | Shared engineering rules, approvals and reporting |
| [AI workflow](docs/AI-WORKFLOW.md) | Client adapters, bounded prompts and read-only rule acceptance |
| [AI skills](docs/AI-SKILLS.md) | Nine focused, reusable agent workflows and combined acceptance smoke |
| [Independent review](docs/AI-REVIEW.md) | Separate reviewer context, calibration, findings and human decision |
| [Local MCP](docs/MCP.md) | Optional isolated browser inspection and explicit tool approvals |

## License

Original project code and documentation are available under the [MIT license](LICENSE). See the [third-party license review](THIRD_PARTY_NOTICES.md) before redistribution. The three npm packages remain private to prevent accidental registry publication.
