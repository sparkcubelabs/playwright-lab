# Release Board integration rehearsal

## Choose a rehearsal

| Command | Scope |
| --- | --- |
| `python3 -B tests/board-lab/gate.py` | Two fixture runs using synthetic identities and a test dashboard. Build the backend first. |
| `npm run board:rehearse` | One [application run](application.mjs) against a disposable database with credential verification, sessions and the React UI. Run `npm run board:build` first. |
| [Release qualification](../release/README.md) | Two application runs with mobile, Postman and performance checks plus the other release gates. |

## Fixture mode

This is test infrastructure. Run it from the project root using the existing locked installation and built backend. It has no durable credentials or persistent user-facing server. Never use its in-memory identity map for real accounts.

Run `npm run build --workspace @sparkcubelabs/backend`, then `python3 -B tests/board-lab/gate.py`. Each execution requires rootless Linux amd64 Podman, the cached PostgreSQL image in pins.json and the matching Playwright Chromium browser. A locally installed k6 is optional. No installation, image pull, existing database or external identity provider is required by this command. The first failure stops the sequence. Repetitions are independent trials.

Each run migrates a fresh cluster, restores into another, checks rollback, concurrent writers and audit ordering, then opens a temporary Express service on loopback. A privileged fixture connection prepares grants. Application queries run as lab_app. Per-run random login proofs, cookie rotation, expiry, CSRF and role checks exercise the seeded contract. The dashboard fixture reads real project data and checks filtered totals against SQL. It has no editing UI. The harness stores only synthetic screenshots, bounded operation counters and test outcomes under test-results/board-lab. Inspect the screenshots manually.

## Exit criteria still open

- 4.07–4.10 need a durable session implementation, production request ordering, independent Postman workflows and interactive release controls including stale reviewer recovery.
- 4.11–4.13 need the React dashboard, full device matrix, approved visual baselines and broader recovery tests.
- 4.14–4.15 need operational redaction review, Grafana verification and an accepted host-specific performance baseline. The optional local workload runs 20 authenticated project reads across two virtual users and checks correctness only.
- 4.16–4.17 need a release-wide security review, complete coverage of shipped code and verified evidence parity across hosted jobs. The manual workflow is separate from required PR checks.

Test fixtures are excluded from application coverage by the existing Vitest source inventory. The coverage gate verifies the two measured applications independently and preserves the 100% pure policy branch requirement.

Use the optional dashboard.json template only with an isolated Prometheus data source that ingests one requests.prom snapshot at a time. These counters reset on each trial. The harness neither starts Grafana nor modifies its configuration.
