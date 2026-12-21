# Release checklist

Run the [maintainer security review](SECURITY-REVIEW.md) and check [third-party obligations](../THIRD_PARTY_NOTICES.md) before distribution.

A candidate becomes a portfolio release only after a human has reviewed evidence for the same commit. Review source, screenshots, history and licensing before pushing to a public remote.

## Candidate identity

Verify version 2.0.0 in the root, frontend, backend, lockfile and OpenAPI document with `python3 -B tests/release/candidate.py`. The three npm packages remain private. Compare the candidate with the [local reference run](CI.md#local-candidate-snapshot) only after checking its identity. A passing run on a branch is evidence for that commit only.

## 1. Reproduce the candidate

Use a clean checkout, the root lockfile, the documented runtime and a supported browser host. Check the registry, integrity hashes and lifecycle scripts in the lockfile before installation. Review dependency diffs separately from formatting changes.

```bash
git status --short
git rev-parse HEAD
sha256sum package-lock.json
npm ci --ignore-scripts --engine-strict --strict-peer-deps
npm ls --depth=0
npm run browser:install
npm run evidence
npm run test:reliability
```

Stop on failure. The last command requires a clean commit. Expect 198 executions across six groups with zero retries. Review failed traces before changing timeouts or assertions. This sample can expose shared state but cannot establish a zero flake rate.

For an end-to-end run, replace the final two npm commands above with the [full release suite](../tests/release/README.md#qualify-the-current-commit) for operational acceptance. It includes both standard and reliability checks.

## 2. Verify the hosted run

- Match the full commit and lockfile digest against all three downloaded manifests. Require clean identities and successful gates. Download before artifact expiry.
- Compare JUnit counts with 378 Vitest, 27 API, 18 Chromium, 15 advanced, 18 Firefox and 18 WebKit executions. Verify 36 Storybook results separately in the JSON report. Require zero failures and skips. Inspect HTML reports, axe attachments and [drawer and theme captures](DESIGN-QUALIFICATION.md).
- Check every source file in the V8 summary. Require at least 95% globally and in each application for each of lines, statements, functions and branches. Require 100% branch coverage on each release policy module and both expected mutation failures. Review uncovered code even when thresholds pass.
- Review audit output as a point-in-time finding. Document unresolved risks. The package pins deliberately retain TypeScript 5.9.3 within the lint tooling peer range.
- For local compatibility checks on a supported host with matching engines installed, run `npm run test:compatibility -- firefox` and `npm run test:compatibility -- webkit`.

## 3. Validate the final commit

Run the [operational suite](../tests/release/README.md) again on clean main. Require LOCAL_CANDIDATE_PASSED and compare the exact local directory with the hosted quality, Firefox and WebKit artifacts using hosted.py. Inspect the eight captures, both operational reports and the CI job logs. Review the current branch tip, release scope and open decisions before approval. An earlier branch run cannot qualify a squash commit.

Run `python3 -B tests/release/hosted.py test-results/release-local-XXXXX` with the exact main run directory, replacing `XXXXX` with its generated suffix. Use a GitHub CLI account with read access to the repository and Actions artifacts. Confirm `MANIFEST_PARITY_ONLY` and inspect the downloaded reports. Recheck the remote main commit and existing tags before publication.

## 4. Decide and publish

Record the SHA, CI run link, reliability result, counts, coverage and known limitations in release notes. Check keyboard navigation, focus restoration, screen reader behavior and mobile usability manually. Use only synthetic examples. Inspect reports and traces for sensitive data before sharing. Keep evidence directories out of Git.

The Task Manager is an in-memory demo. The [board](BOARD.md) has authenticated PostgreSQL workflows with disposable qualification data. Browser engines do not represent every device or branded browser. The small k6 workload measures latency. Production capacity remains unqualified. Review package versioning, licensing and repository visibility separately before creating a tag. Any code or dependency change needs fresh evidence.
