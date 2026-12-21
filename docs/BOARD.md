# Release Readiness Board lab setup

## Run the application rehearsal

Start from a clean checkout after [workspace setup](../README.md#run-the-project). Use rootless Podman on Linux amd64, the locked Chromium binary and a trusted lab host. Review the [PostgreSQL pin](../tests/board-lab/pins.json) before the initial image download. Skip the pull when the pinned image is already cached.

```bash
podman pull docker.io/library/postgres@sha256:07315615d76e42127d2030b527f049d8a0af49e64f2b6fe6fcde26f9ce4bf786
npm run browser:install
npm run board:build
npm run board:rehearse
```

The rehearsal starts the servers and browser, then cleans up before exiting. Inspect the new `test-results/board-lab/<run-id>/live.json` for `REHEARSAL_PASSED`, the two distinct cluster identities and removal. The restore fingerprint covers the seeded base schema before session and React checks. For the complete release run use [operational qualification](../tests/release/README.md).

## Manual lab setup

Use a fresh disposable lab database with separate `lab_owner` and `lab_app` roles and a private Unix socket. Run `npm run board:build` before manual startup. The ordinary Task Manager build does not produce the separate board entry.

After reviewing [migration prerequisites](MIGRATIONS.md), use `npm run board:migrate -- up` to apply the two base migrations and the session migration. Do not mix the legacy migration command into an upgraded database. Use `LAB_PG_SOCKET` and `LAB_PG_DATABASE` for the manual migration and `npm run board:start`. The server serves the board at [http://127.0.0.1:43103/](http://127.0.0.1:43103/) by default. The HTML entry for the board lives in its own output directory. Manual provisioning is outside this rehearsal. Startup has no default account. For an automated demonstration with synthetic accounts, use the disposable rehearsal above.

## Scope of verification

Before deployment, review role grants and reversal, account lifecycle, TLS proxy configuration, shared rate limits, session revocation during concurrent writes, list query scaling and response snapshots. The local rehearsal establishes no production deployment approval. The manual upgrade command and a durable environment require separate qualification.
