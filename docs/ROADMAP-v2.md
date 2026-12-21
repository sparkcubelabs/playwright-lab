# Release Readiness Board v2.0

## 2.0.0 candidate scope

The [board](BOARD.md) and the Task Manager ship in the same source tree. The board includes project roles, server-side sessions, conditional decisions, PostgreSQL audit history and a React interface. The [API examples](../contracts/v2/README.md) and [operational rehearsal](../tests/release/README.md) are separate entry points.

The table below preserves the original plan. It does not certify every milestone. The delivered Grafana exercise uses measured snapshots, Postman runs locally, and mobile checks use emulation. See [traceability](TRACEABILITY-MATRIX.md#release-readiness-board) for outstanding objectives and the [release checklist](RELEASE.md) for publication criteria. Preserve both existing v1 tags.

## Example workflow

A reviewer opens a ready release on desktop. QA reopens a blocking defect on mobile. The reviewer submits the stale approval. The API rejects it and the dashboard explains why. After a developer submits a fix and QA verifies it, the reviewer can approve the latest revision. Restarting the service preserves the decision and history.

## Baseline and authority

The [v1.0.1 release](https://github.com/sparkcubelabs/playwright-lab/releases/tag/v1.0.1) points to 807401ec5881f17d9b4cf1c9aef338a22a537a44. The README's v1.0.0 execution and coverage figures belong to that earlier tag. The maintainer verified a clean checkout before applying the 4.00 patch. HEAD, origin/main and the v1.0.1 tag resolved to the same commit.

| Baseline item | Evidence |
| --- | --- |
| Root package-lock.json SHA-256 | `f9753af3b6ec0c906446baace06527ef7974aa42b32e64d2608e67afe70914c0` |
| Local tools | Node.js v26.15.0 and npm 11.21.3 |
| Hosted result | The maintainer's Actions screenshot shows Quality gates run #14 passing for [807401e](https://github.com/sparkcubelabs/playwright-lab/commit/807401ec5881f17d9b4cf1c9aef338a22a537a44). |
| Evidence gaps | The v1.0.1 coverage summary and hosted artifact contents remain unverified. At the 4.00 baseline no v2 tests had run. |

- [Requirements and role decisions](REQUIREMENTS.md#release-readiness-board)
- [Architecture and data model](ARCHITECTURE.md#release-readiness-board)
- [Test strategy and thresholds](TEST-STRATEGY.md#release-readiness-board)
- [Planned verification](TRACEABILITY-MATRIX.md#release-readiness-board)

## Original delivery plan

The original estimate was 20–24 weeks at 8–10 hours per week. Implementation combined several milestones into application, operations and release qualification packages.

| Phase | Deliverable | Exit evidence |
| --- | --- | --- |
| 4.00 | Baseline and requirements | Record release identity and evidence gaps. Review proposed rules and mappings. |
| 4.01 | Compatibility and supply chain | Check runtime pins, peer ranges, upstream support, license, advisories, integrity and install scripts before each adoption. Separate compiler upgrades. |
| 4.02 | Theme and UI primitives | Compare light and dark states, focus, contrast and mobile layout. |
| 4.03 | Storybook | Build stories for pending, empty, blocked, failed and stale states. |
| 4.04 | Domain policies | Verify transition tables, access boundaries and mandatory checks. |
| 4.05 | PostgreSQL and migrations | Prove clean setup, upgrade, rollback and persistence on restart. |
| 4.06 | OpenAPI, Express, Swagger UI and Postman | Validate request and error examples against a local seeded API. Review schema drift. |
| 4.07 | Authentication and roles | Test the permissions matrix, session expiry and CSRF in API tests and Postman. |
| 4.08 | Project and release dashboard | Demonstrate project switch, refreshed state and protected routes. |
| 4.09 | Defect lifecycle | Run QA and developer flows with independent identities. Update Postman. |
| 4.10 | Approval, concurrency and audit | Verify both race orders, 412 recovery, revocation and rollback. Add conditional request examples. |
| 4.11 | Analytics | Reconcile accessible chart totals with persistent records. |
| 4.12 | Mobile, accessibility and visuals | Review keyboard and touch journeys plus deterministic screenshots. |
| 4.13 | Contracts and resilience | Pass schema checks, Postman data-driven workflows and failure recovery. |
| 4.14 | Logs and metrics | Inspect redaction, bounded labels and Grafana dashboards. |
| 4.15 | Performance | Publish reproducible k6 workload and measured baseline. |
| 4.16 | Coverage and security | Enforce per-package 95% floors, policy branch targets and dependency review. |
| 4.17 | CI and reliability | Match manifests across jobs, including Postman CLI. Repeat isolated suites without retries. |
| 4.18 | Release review | Review public examples, documentation, sanitized Postman publication and demo. Tag only the validated commit after approval. |

## Historical Phase 4.00 review

- [x] Record clean local baseline, hosted run identity and evidence gaps.
- [x] Record the four [approved design decisions](REQUIREMENTS.md#phase-400-decisions).
- [ ] Verify the final documentation links, v1 migration mappings and planned test status.
- [ ] Review the scoped pull request before beginning dependency evaluation.

## Phase 4.01 frontend dependency review

The December 19, 2026 trial used commit `80b9916`, Node.js 26.15.0 and npm 11.21.3. The four candidates below were eligible for a controlled Phase 4.02 build. This review leaves the application, compiler, manifests and root lockfile unchanged.

| Frontend candidate | Exact version | Declared license | Reason for trial |
| --- | --- | --- | --- |
| tailwindcss | 4.3.5 | MIT | Theme tokens and responsive utilities |
| @tailwindcss/vite | 4.3.5 | MIT | The peer range includes Vite 8.4.4 |
| lucide-react | 1.94.0 | ISC | The peer range includes React 19.3.1 |
| @radix-ui/react-dialog | 1.3.6 | MIT | React and React DOM 19.3.1 fit the peer ranges |

Keep Tailwind and its Vite plugin in frontend devDependencies. Declare the other two as frontend dependencies when used. Dialog already pulls in Slot. Defer a direct Slot dependency and class helpers until there is a concrete use. Recheck upstream support and advisories at adoption. A successful resolution alone cannot establish runtime compatibility or future maintenance.

### Evidence and boundaries

The isolated lock-only resolution used strict engines and peers with lifecycle scripts disabled. It added 53 entries and changed metadata on three existing entries. The trial policy passed eight tests. npm audit reported zero known vulnerabilities across 351 dependencies at the time of the trial.

- Baseline lock SHA-256 `f9753af3b6ec0c906446baace06527ef7974aa42b32e64d2608e67afe70914c0`
- Trial lock SHA-256 `7468bfefa65cfc86f21dda8d7d034e4a3c955155da036de5f61b905d8a877c23`

The optional development archive `@tailwindcss/oxide-wasm32-wasi@4.3.5` contains six bundled dependencies. The trial verified its SHA-512 digest against the recorded integrity value and matched all seven manifest names, versions and licenses. The [reviewed lock records](../scripts/oxide_bundle.json) pin the complete subtree. The offline checker validates the parent registry source and integrity metadata, accepts only the recorded children, counts their licenses and rejects other bundle markers. The checker does not download the archive or inspect its code.

The bundled `@tybys/wasm-util@0.10.3` declares `prepare` with command `npm run build`. This review accepts its presence only under the existing [script-disabled installation policy](https://docs.npmjs.com/cli/v11/commands/npm-ci/#ignore-scripts). The command was not run and its underlying build was not assessed. No script execution exception is granted.

### Adoption and renewal

1. Reproduce the resolution before installing. Investigate lock drift, dependency source changes or new hooks. Review any change to the pinned records alongside the parent archive and all child manifests. Never refresh the fixture automatically from a proposed lock.
2. Run both supply-chain scripts and audit the new lock. Keep `npm ci --ignore-scripts --engine-strict --strict-peer-deps` and review install-script inventory.
3. Validate a real build, accessibility, keyboard focus, responsive behavior and browser compatibility before merging the frontend. Build tools and imported code can execute during these checks even with install scripts disabled.
