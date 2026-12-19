# Release Readiness Board v2.0

Phase 4.00 planning baseline for Sparkcube Playwright Lab. No v2 code has shipped. Keep the v1.0.0 and v1.0.1 tags unchanged.

A reviewer opens a ready release on desktop. QA reopens a blocking defect on mobile. The reviewer submits the stale approval. The API rejects it and the dashboard explains why. After a developer submits a fix and QA verifies it, the reviewer can approve the latest revision. Restarting the service preserves the decision and history.

## Baseline and authority

The [v1.0.1 release](https://github.com/sparkcubelabs/playwright-lab/releases/tag/v1.0.1) points to 807401ec5881f17d9b4cf1c9aef338a22a537a44. The README's v1.0.0 execution and coverage figures belong to that earlier tag. The maintainer verified a clean checkout before applying the 4.00 patch. HEAD, origin/main and the v1.0.1 tag resolved to the same commit.

| Baseline item | Evidence |
| --- | --- |
| Root package-lock.json SHA-256 | `f9753af3b6ec0c906446baace06527ef7974aa42b32e64d2608e67afe70914c0` |
| Local tools | Node.js v26.15.0 and npm 11.21.3 |
| Hosted result | The maintainer's Actions screenshot shows Quality gates run #14 passing for [807401e](https://github.com/sparkcubelabs/playwright-lab/commit/807401ec5881f17d9b4cf1c9aef338a22a537a44). |
| Evidence gaps | The v1.0.1 coverage summary and hosted artifact contents remain unverified. No v2 tests have run. |

- [Requirements and role decisions](REQUIREMENTS.md#release-readiness-board)
- [Architecture and data model](ARCHITECTURE.md#release-readiness-board)
- [Test strategy and thresholds](TEST-STRATEGY.md#release-readiness-board)
- [Planned verification](TRACEABILITY-MATRIX.md#release-readiness-board)

## Delivery plan

Allow roughly 20–24 weeks at 8–10 hours per week. Re-estimate after the first PostgreSQL-backed screen. Review one milestone at a time and test behavior when introduced.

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

## Phase 4.00 review

- [x] Record clean local baseline, hosted run identity and evidence gaps.
- [x] Record the four [approved design decisions](REQUIREMENTS.md#phase-400-decisions).
- [ ] Verify the final documentation links, v1 migration mappings and planned test status.
- [ ] Review the scoped pull request before beginning dependency evaluation.
