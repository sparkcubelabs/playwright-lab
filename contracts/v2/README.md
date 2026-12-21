# Release Board contract preview

The [OpenAPI 3.1 document](openapi.json) describes the 2.0.0 board. Run the preview from the repository root after the locked installation and Chromium setup. Use the [board guide](../../docs/BOARD.md) to exercise the application against PostgreSQL.

- Run `python3 -B contracts/v2/check.py` for asset validation, contract examples, schema comparison, Postman request replay and a Chromium rendering test.
- Run `python3 -B contracts/v2/check.py --serve` and open <http://127.0.0.1:4179/docs>. Stop with Ctrl+C. The versioned specification is served at `/openapi.json`.
- Import `reference.postman_collection.json` into a local workspace with this synthetic server running. Use only the bundled examples. Regenerate with `node contracts/v2/reference.mjs --write` after reviewing the OpenAPI diff. Keep independent workflows separate.

The Express example server runs only on loopback. Each response is an independent example. The identity, CSRF field and decision validators are synthetic. Use the separate [board rehearsal](../../tests/release/README.md) for session, persistence and multi-user tests. Node replays collection requests and checks responses independently. It does not execute the Postman sandbox scripts. No v1 routes change.

The specification defines 14 operations and a 16 KiB JSON body limit. Text limits count Unicode code points. Validation compares strict Zod bodies with a subset of JSON Schema. Full OpenAPI conformance validation remains separate. These checks are outside the Vitest coverage metric.

## Local documentation assets

The first run downloads the Swagger UI distribution 5.36.0 (Apache-2.0) from the npm registry. The helper verifies the pinned SHA-512 digest before reading two regular files into ignored test output. The browser loads local CSS and JavaScript with submission and remote validation disabled. The distribution and its Scarf install hook are absent from the npm dependency graph. Review the distribution separately during upgrades. The project npm audit does not cover this archive. Never publish cached assets or include them in test evidence.
