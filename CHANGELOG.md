# Changelog

## [2.0.0]

See the [board setup](docs/BOARD.md) and [operational checks](tests/release/README.md). The existing Task Manager remains available through its original commands. There is no task data migration.

- Add a React Release Readiness Board with project roles, session login, CSRF checks and conditional approval updates.
- Persist release decisions, defects, checks and audit events in PostgreSQL.
- Include 14 OpenAPI operations, local Swagger examples, Storybook states and Postman workflows.
- Exercise restore and migration replay, browser compatibility, mobile accessibility, k6 latency sampling and Grafana dashboard retrieval.
- Check the release commit, dependency pins, evidence completeness and hosted manifests. See the [release checklist](docs/RELEASE.md) for publication criteria.

## [1.0.1]

- Check npm sources, integrity metadata, install flags and sensitive paths before CI installs.
- Add weekly dependency checks, contributor guidance and private reporting instructions.

## [1.0.0](https://github.com/sparkcubelabs/playwright-lab/releases/tag/v1.0.0) — 2026-12-17

Released the TypeScript Task Manager with API, React component, cross-browser,
accessibility and responsive tests. The [release commit](https://github.com/sparkcubelabs/playwright-lab/commit/5cb8b6a1c1197b29d2f254269f56d06bfd069e32)
passed 157 hosted test executions across three CI jobs.
