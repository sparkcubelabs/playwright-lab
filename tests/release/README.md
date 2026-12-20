# Release board qualification

Run from the root of a clean commit. Keep the existing Node, npm, Playwright Chromium, Firefox, WebKit and PostgreSQL image pins. Install no new project dependencies. Use a disposable lab host and a local Postman CLI on PATH. The application rehearsal never contacts an existing application database.

## B · Operational checks

Run `python3 -B tests/release/run.py --pull` to resolve the current linux/amd64 manifests of docker.io/grafana/k6 and docker.io/grafana/grafana, pull by digest and record both references. Review the resolved images before release acceptance. For reviewed repeats export LAB_K6_REF and LAB_GRAFANA_REF as full repository@sha256 references from summary.json and omit --pull with those images already cached. Without a k6 reference a native k6 on PATH is allowed. Grafana requires a local image. No pull is performed without the flag. npm audit, missing Swagger assets, and CLI startup can require internet access.

The k6 container uses host networking to reach the temporary loopback HTTP server. The generated script and ephemeral cookie enter through stdin. Use only a trusted image. Grafana binds a random localhost port with a random password, denies anonymous access and is removed after checking the dashboard API. The dashboard contains two static measured latency panels. It does not provide a continuous metrics pipeline or a visual rendering assertion. The 60-request workload uses two virtual users, 48 reads and 12 distinct release creations confirmed in PostgreSQL. Values are observations, with no speed SLA implied.

The Postman collection generator writes only into the private disposable workspace and uses test accounts. The default CLI profile is isolated by the rehearsal HOME. The raw report and collection are deleted, and only counts are retained. The app smoke checks use emulated devices, not physical phones. Each trial executes the existing 49 checks before operational extensions. Read both ops files even if the existing harness prints REHEARSAL_PASSED. Any missing extension blocks local acceptance.

The command runs the original quality suite, audit, supply-chain and mutation tests, API contracts, migrations, Storybook, compatibility, reliability and two live journeys. Test reports remain under test-results. Upload the fresh release-local ZIP only after checking its contents. Missing browsers, failed requests, incomplete axe results, skipped cases and cleanup failures require review.

## C · Candidate and final review

On the reviewed integration commit, `python3 -B tests/release/candidate.py` prints and checks a metadata-only patch. It changes the private root and both private workspaces to 2.0.0, their lock entries and two dependent rehearsal pins. Review the diff, update notices, release notes, README, test counts, traceability and support boundaries before committing any version change. No new dependency versions are intended. Rerun B on the final main commit after merging. Any squash, code edit or lock change invalidates previous release evidence.

For a successful main push run with artifacts available, run `python3 -B tests/release/hosted.py test-results/release-local-XXXXX` with that exact local report directory. It reads GitHub Actions via gh and compares the three hosted manifests, local checks and version metadata. No external writes occur. MANIFEST_PARITY_ONLY requires independent provenance review. Check the original reports against the GitHub run and current tags before approval.

Outstanding release decisions include production credential provisioning, session races and throttling, migration privilege review, restricted live metrics and log redaction, real device and keyboard review, performance budgets, hosted Postman and operational CI, demo, rollback and human release approval. A successful local run alone does not close these decisions. No release or tag is created.

The evidence ZIP includes a sanitized variable-based Postman reference. Run only on a fresh synthetic fixture. Provide qaPassword, devPassword and reviewPassword in a private local environment. The collection asserts all 14 method/path pairs against OpenAPI at generation. It writes one named release and should only be run once per seed. Never publish resolved values or a raw reporter export.

## Browser preflight

Use the repository's locked Playwright CLI. Run `node tests/release/preflight.mjs --install-browsers` to install the pinned Firefox and WebKit binaries in the user cache and smoke-test all browsers. Omit the option for an entirely local check. The runner always checks browser readiness before expensive suites. On a missing system library, review the exact launch diagnostics for this host. Do not treat a failed preflight as a qualification result.

The mobile checks use explicit contexts for axe and wait for the refreshed release response. The evidence retains the failing operation, classified reason and line without raw page contents or exception strings. Independent test cases check cleanup and reporting with simulated browser failures.
