# Release board integration candidate

Use a fresh disposable lab database with the existing lab_owner and lab_app roles and a private Unix socket. Keep the v1 Task Manager on its normal build and test commands. Run `npm run board:build` before `npm run board:rehearse`. The rehearsal owns its synthetic credentials, tests the session migration after restoring the original schema, then removes the disposable database. Default rehearsal behavior stays available without the application option.

The manual `npm run board:migrate -- up` command combines the base migrations and session migration. Do not mix the legacy migration command into an upgraded database. Use `LAB_PG_SOCKET` and `LAB_PG_DATABASE` for the manual migration and `npm run board:start`. The server binds to loopback on port 43103 by default. The HTML entry for the board lives in its own output directory. Manual provisioning is outside this rehearsal. Startup has no default account.

Before deployment, review role grants and reversal, account lifecycle, TLS proxy configuration, shared rate limits, session revocation during concurrent writes, list query scaling and response snapshots. The local rehearsal establishes no production deployment approval. The manual upgrade command and a durable environment require separate qualification.
