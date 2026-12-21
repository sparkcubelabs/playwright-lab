# Release board qualification

Run from the root of a clean commit. Keep the existing Node, npm, Playwright Chromium, Firefox, WebKit and PostgreSQL image pins. Install no new project dependencies. Use a disposable lab host and a local Postman CLI on PATH. The application rehearsal never contacts an existing application database.

## Qualify the current commit

Start with [workspace setup](../../README.md#run-the-project) and cache the [PostgreSQL image](../../docs/BOARD.md#run-the-application-rehearsal). On Fedora use the locked Chromium and Firefox binaries on the host. The example below uses rootless Podman for WebKit. Review the [pinned image digests](candidate.py) and the host networking requirements below before first use.

For a new host, install the browser binaries and cache WebKit with these commands.

```bash
npm exec --offline -- playwright install chromium firefox
python3 -B tests/release/run.py --container-webkit --pull-webkit --preflight-only
```

Run the following from the repository root with the approved images cached. Add `--pull` to the last command if k6 or Grafana is missing. On a supported host with native WebKit, omit `--container-webkit`.

```bash
git status --short
python3 -B tests/release/candidate.py
python3 -B tests/release/run.py --container-webkit --copy-to "$HOME/Downloads"
```

Require `LOCAL_CANDIDATE_PASSED` with no failures. Keep the exact new ZIP and its matching directory under `test-results`. A `REVIEW` archive helps diagnose a failure. Never select an archive by modification time.

## Operational checks

Run `python3 -B tests/release/run.py --pull` to cache the pinned k6 and Grafana images. Omit --pull for cached images. On Fedora add --container-webkit and add --pull-webkit only on first use. The [candidate checks](candidate.py) define the digests. Native k6 and mutable image tags cannot qualify a release. The audit, Swagger asset download and CLI startup can require internet access.

The k6 container uses host networking to reach the temporary loopback HTTP server. The generated script and ephemeral cookie enter through stdin. Use only a trusted image. Grafana binds a random localhost port with a random password, denies anonymous access and is removed after checking the dashboard API. The dashboard contains two static measured latency panels. It does not provide a continuous metrics pipeline or a visual rendering assertion. The 60-request workload uses two virtual users, 48 reads and 12 distinct release creations confirmed in PostgreSQL. Values are observations, with no speed SLA implied.

The live Postman workflow writes its resolved collection into a private disposable workspace and uses synthetic accounts. The default CLI profile is isolated by the rehearsal HOME. The raw report and collection are deleted, and only counts are retained. The app smoke checks use emulated devices, not physical phones. Each trial executes the existing 49 checks before operational extensions. Read both ops files even if the existing harness prints REHEARSAL_PASSED. Any missing extension blocks local acceptance.

The release runner executes the standard quality suite, audit, supply-chain and mutation tests, API contracts, migrations, Storybook, compatibility, reliability and two live journeys. Test reports remain under test-results. Upload the fresh release-local ZIP only after checking its contents. Missing browsers, failed requests, incomplete axe results, skipped cases and cleanup failures require review.

## Candidate and final review

Run `python3 -B tests/release/candidate.py` to check the private manifests, lock entries, API version and dependent rehearsal pins. The final gate requires all 25 steps in order, two live trials, 22 evidence hashes and confirmed cleanup. Hashes detect changes after capture and provide no independent signature. Repeat on the final main commit after merging. Any squash, code edit or lock change invalidates previous release evidence.

For a successful main push run with artifacts available, run `python3 -B tests/release/hosted.py test-results/release-local-XXXXX` with that exact local report directory. It reads GitHub Actions via gh and compares the three hosted manifests, local checks and version metadata. No external writes occur. MANIFEST_PARITY_ONLY requires independent provenance review. Check the original reports against the GitHub run and current tags before approval.

Record manual keyboard, screen reader and device results, review rollback and migration privileges, and obtain human approval. Production credential provisioning, distributed throttling, continuous monitoring and performance budgets are outside the lab qualification. Review concurrent session changes and log redaction separately. A successful local run alone does not close these decisions. No release or tag is created.

The evidence ZIP includes a sanitized variable-based Postman reference. Run only on a fresh synthetic fixture. Provide qaPassword, devPassword and reviewPassword in a private local environment. The collection asserts all 14 method/path pairs against OpenAPI at generation. It writes one named release and should only be run once per seed. Never publish resolved values or a raw reporter export.

## Browser preflight

Use the repository's locked Playwright CLI. Run `node tests/release/preflight.mjs --install-browsers` to install the pinned Firefox and WebKit binaries in the user cache and smoke-test all browsers. Omit the option for an entirely local check. The runner always checks browser readiness before expensive suites. On a missing system library, review the exact launch diagnostics for this host. Do not treat a failed preflight as a qualification result.

The mobile checks use explicit contexts for axe and wait for the refreshed release response. The evidence retains the failing operation, classified reason and line without raw page contents or exception strings. Independent test cases check cleanup and reporting with simulated browser failures.

## Fedora and WebKit

The optional Linux amd64 path uses rootless Podman to run WebKit in the matching Playwright Noble image. Use only on a trusted local machine for these lab pages. Host networking provides access to the disposable loopback HTTP servers. Playwright's browser server is unauthenticated and is bound to 127.0.0.1 with the default random path. Do not forward the port or share raw browser logs. The only bind mount is a read-only temporary copy of the locked playwright-core package. No checkout, home directory or Podman socket is mounted. The container runs as root inside a rootless user namespace with capabilities dropped. The host browser libraries are unchanged.

Run `python3 -B tests/release/run.py --container-webkit --pull-webkit --preflight-only` for the first check. The image tag follows Playwright 1.66.0. Rerun with --container-webkit and no --pull-webkit for a cached image. The test runner records the inspected image digest and uses the immutable local image ID. Firefox and Chromium keep using native browsers. Do not set LAB_WEBKIT_WS manually.

Pass --copy-to with an existing directory to receive a uniquely named evidence ZIP, even after a failed browser preflight in a full run. Each summary identifies the checkout and report status. A preflight-only run does not produce qualification evidence. Never select a release archive by modification time. A REVIEW archive is diagnostic only.
