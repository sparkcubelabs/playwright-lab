# PostgreSQL migration tooling

D-010 adopts pg 8.23.1, @types/pg 8.23.1 and node-pg-migrate 9.0.1. Install the root lockfile with development dependencies and lifecycle scripts disabled. The Task Manager uses memory. The board requires an initialized database and checks its connection at startup.

Run `npm run test:migrations` from the repository root. CI runs this Node test suite separately from Vitest. It checks paths, configuration, session rejection and client cleanup using temporary files and injected clients. It does not start PostgreSQL.

## Operating boundary

Phase 4.05C2 adds two [release schema migrations](RELEASE-SCHEMA.md). Use a fresh, dedicated lab database. Never copy recovery fixtures into the application directory. Keep only reviewed ESM files there, named with a unique 13-digit epoch in milliseconds, a hyphen, a lowercase slug and the .js extension. Export up and down functions. Preserve applied files unchanged.

Set LAB_PG_SOCKET to an absolute, private socket directory and LAB_PG_DATABASE to an isolated lab database such as lab_demo. Provision lab_owner with login and schema creation rights in public, without cluster administration rights. Use only a trusted local server and reviewed migration files. Connection checks are guardrails, not server authentication. No URL or network fallback is configured. Keep secrets out of the repository.

### Choose one migration catalog

- **Board application.** Provision `lab_owner` and `lab_app` first. Run `npm run board:migrate -- up` for the two base files and the [session migration](../apps/backend/1797760002000-sessions.js). This wrapper accepts only `up`. It creates no users or example credentials. See [board setup](BOARD.md).
- **Base schema only.** Use `npm run db:migrate -- up` for the two-file migration lab. This catalog omits sessions. Never use it to manage an upgraded board. Only in a dedicated base lab, after explicit approval and backup verification, `npm run db:migrate -- down-one` attempts one rollback.

The runner orders files and uses a transaction with the `public.lab_history` ledger. No migration runs during an ordinary build, unit test or server startup. Review rollback guards and restore procedures before any change.

The qualification drill covered synthetic rows, upgrade, rollback and logical restore on PostgreSQL 18.7. The C2 trial checks upgrade and logical restore against the application tables. Record NFR-109 execution separately for each commit. The [adapter probe](../tests/migrations/board.mjs) and [fixture workflow](../.github/workflows/board-lab.yml) check different layers.
