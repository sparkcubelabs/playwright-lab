# Continuous integration

## v2.0.0 verification

The [quality workflow](../.github/workflows/quality.yml) runs one Chromium job and two compatibility jobs. The standard manifest contains eleven gates and 438 Vitest and Playwright executions. Storybook contributes 36 more and the compatibility jobs contribute 18 each. The 510 subtotal excludes the separate Node, Python, contract and migration checks. It is an expected count, not a result.

The Chromium job also checks release metadata, release regressions, mobile helper behavior, migration tooling, Swagger UI and API examples. The [manual board workflow](../.github/workflows/board-lab.yml) invokes the fixture gate and retains its synthetic results for seven days. The [full operational rehearsal](../tests/release/README.md) runs separately on the lab host. Passing the three quality jobs alone cannot establish that the board, Postman, k6 and Grafana checks passed.

For publication, compare the clean main commit, lockfile, workflow attempt and local evidence using the [release checklist](RELEASE.md).

### Local candidate snapshot

Commit `1eaaab3a77dfab74c47d8af6716235e920ac498f` passed all 25 local steps on 21 December 2026. Quality run `20261221T070231Z-7ef962c9` reported the following Vitest V8 coverage. These numbers apply only to that commit, before the documentation revision.

| Scope | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Combined | 98.96% | 97.23% | 100% | 100% |
| Backend | 99.39% | 97.85% | 100% | 100% |
| Frontend | 98.52% | 96.69% | 100% | 100% |

The local archive contained 22 matching file hashes. Each rehearsal used a source cluster and a separate restore target. This record supplies a comparison point for the next run. Hosted results and publication require separate verification.

## Historical Task Manager runs

The 3B.11 first hosted run passed on December 16, 2026. Commit 430964e; [run 49895904258](https://github.com/sparkcubelabs/playwright-lab/actions/runs/49895904258); all nine gates passed, 80/80 tests passed, zero failed/skipped, zero vulnerabilities reported, clean identity verified and 39 files uploaded (527,806-byte archive). Artifact upload is verified from logs; independent inspection of the downloaded archive is separate.

The second hosted run (3B.12) also passed on December 16, 2026: commit f787477, [run 49910607571](https://github.com/sparkcubelabs/playwright-lab/actions/runs/49910607571), all nine gates and 80/80 tests passed, zero failed/skipped and zero vulnerabilities reported. The job summary reported 37.14% Vitest-only line coverage and the logs confirmed 39 evidence files uploaded. Rule/skill behavior is not a CI assertion.

The third hosted run (3B.13) passed on December 16, 2026: commit 708bd8a, [run 49912476810](https://github.com/sparkcubelabs/playwright-lab/actions/runs/49912476810), all nine gates and 80/80 tests passed, zero failed/skipped and zero vulnerabilities reported. The logs confirm 39 files uploaded (527,841-byte archive), and the job summary reports 37.14% Vitest-only line coverage. AI discovery, independent review and behavior are separate human acceptance activities.

The fourth hosted run (3B.14) passed on December 16, 2026: commit d49873e, all nine gate exit codes zero, 80/80 tests passed, zero failures/skips, 37.14% Vitest-only line coverage, one artifact listed and total workflow duration 1m 22s (supplied job summary). Full downloaded artifact contents and log-level audit details for this run were not independently inspected. External MCP installation, model behavior and live browser exploration are not CI quality gates.

The fifth hosted run (3B.15) passed on December 17, 2026: commit e059168, nine gate exit codes zero, 80/80 tests passed, zero failures/skips, 37.14% Vitest-only line coverage, one artifact listed and total workflow duration 1m 3s (supplied job summary). The local MCP smoke was reported separately. Full artifact contents and log-level audit details for this run were not independently inspected.

The sixth hosted run (3B.16A/B) passed on December 17, 2026: commit 0c0acb0, all ten gate exit codes zero, 86/86 test executions (35/27/18/6), zero failures/skips, 37.14% Vitest-only line coverage, one artifact listed and duration 1m 33s (supplied job summary). The local advanced HTML report showed six passed, zero flaky/failed/skipped. Raw artifact contents and log-level audit details remain unreviewed.

The seventh hosted run (3B.16C) passed on December 17, 2026: commit 3f20826, [run 50083302219](https://github.com/sparkcubelabs/playwright-lab/actions/runs/50083302219), three jobs, all gate exit codes zero, 122/122 executions (86 + 18 + 18), zero failed/skipped, 37.14% Vitest-only line coverage, three artifacts listed and a total duration of 1m 48s. These observations are from the supplied job summary; manifests, report contents and audit log remain to be inspected independently.

The eighth hosted run (3B.16D) passed on December 17, 2026: commit 5c3a6ac, three jobs, all gate exit codes zero, 122/122 executions, zero failed/skipped, 37.14% Vitest-only line coverage, three artifacts listed, total duration 2m 41s (supplied job summary). The supplied local terminal log reported PASS for all seven reliability commands and 171/171 executions (run 20261217T151244Z-29f04727). Raw manifest and downloaded CI report inspection remain separate.

## Execution

The [Quality gates workflow](../.github/workflows/quality.yml) runs for pushes to main, pull requests targeting main, and manual dispatch. The existing Chromium quality job uses a GitHub-hosted Ubuntu 24.04 runner, Node 26.15.0 from .nvmrc, the bundled npm 11.21.3 and Python 3.12 (latest patch resolved by setup-python). The evidence manifest records the actual versions. The runner is disposable, not the personal NUC.

1. Check out the exact workflow revision with read-only repository access and no persisted Git credentials.
2. Check runtime versions; install the committed lockfile with engine/peer checks and dependency lifecycle scripts disabled. Record installation-script review output.
3. Install Chromium for the locked Playwright version and system browser packages on the disposable Ubuntu host. Do not copy the OS dependency-install command to Fedora. This setup uses the host runner's package-manager privileges.
4. Verify a clean working tree and the expected commit, then run all eleven local evidence gates once.
5. On success, check the manifest's PASS status, clean-tree flag and exact commit, summarize gates/test counts and verify that the tree is still clean.
6. Upload the evidence tree on success or failure unless the run is cancelled. If installation fails before evidence exists, read the failed setup step's Actions log; no complete evidence is claimed.

The job has a 20-minute limit, cancels superseded runs on the same ref, retains one worker per existing Playwright suite, and adds no test retries. No npm/browser cache, secrets, deployments, self-hosted runner or AI service is configured. Runtime downloads, npm audit, GitHub Actions and artifact storage require network access. GitHub-hosted usage may consume repository/account Actions and storage allowances. Dependency audit findings are point-in-time results.

## Additional browser compatibility jobs (3B.16C)

The matrix adds two independent Ubuntu 24.04 jobs, Firefox and WebKit, without modifying the existing Chromium evidence job. Each checks out the same workflow revision, installs the locked dependencies with lifecycle scripts disabled, installs only its pinned browser and Ubuntu system dependencies, and runs `npm run test:compatibility -- <browser>`. The runner builds the frontend and executes the original 18 regression/smoke cases using the separate compatibility config; advanced Chromium-only specs are excluded. Both jobs use one worker, zero retries, independent fixtures and a 20-minute job limit. Matrix fail-fast is disabled so a failure in one engine does not cancel evidence for the other.

Each job checks clean commit identity, records the lockfile digest and target browser metadata, checks both command exit codes, requires 18 passed with zero failed/skipped from JUnit and a nonempty HTML report, and publishes separate evidence as `compatibility-<browser>-<run-id>-<attempt>`. A failed or missing required report fails that job. Reports are retained for 14 days; available evidence uploads even on failure unless cancelled. Setup failures before a manifest is created are recorded in Actions logs, not presented as a completed test run.

The historical 3B.16C acceptance criteria required all three jobs green for the intended commit, the original 86 passing executions and 18/18 on each additional engine (122 total executions across jobs), the three corresponding artifacts and matching clean commit/lockfile identity. Inspect the downloaded manifests and reports; a job summary alone is not full artifact inspection. Run #7 met the visible job-summary counts; complete artifact acceptance still requires downloaded evidence review. The local Fedora release run now requires native Chromium and Firefox plus the pinned WebKit container. Existing branch protection is not modified; required checks must be configured separately if desired.

## Opt-in reliability evidence (3B.16D)

At 3B.16D the regular hosted three-job workflow and its 122 expected executions were unchanged. The separate `npm run test:reliability` command requires a clean commit, runs on the local reference workstation with pinned Chromium, and collects a manifest, logs, JUnit and HTML reports from three repeated/parallel suites and three independent reverse-order browser spec groups. It adds 171 expected executions only when requested. A failed or missing check blocks 3B.16D acceptance; do not make test retries or increased timeouts a substitute for diagnosis. Its ignored local evidence is not automatically uploaded by the standard CI workflow.

## Candidate gates

The main job expects 378 Vitest, 27 Playwright API, 18 Chromium baseline and 15 advanced results plus 36 separate Storybook cases. The optional reliability run expects 198 executions, including 45 advanced repetitions. The advanced report includes [appearance captures](DESIGN-QUALIFICATION.md). Local pixel comparisons run separately.

The evidence runner checks the source inventory against both application workspaces and requires exercised lines in the HTTP adapter, frontend client and React UI. Vitest enforces the [coverage minimums](TEST-STRATEGY.md). Startup files remain in the denominator.

## Action versions

Actions are pinned by full release commit SHA. Review upstream changes and security advisories before updating pins.

| Action | Release | Source |
| --- | --- | --- |
| checkout | v7.0.1 | [Release](https://github.com/actions/checkout/releases/tag/v7.0.1) |
| setup-node | v7.2.0 | [Release](https://github.com/actions/setup-node/releases/tag/v7.2.0) |
| setup-python | v7.1.0 | [Release](https://github.com/actions/setup-python/releases/tag/v7.1.0) |
| upload-artifact | v7.0.2 | [Release](https://github.com/actions/upload-artifact/releases/tag/v7.0.2) |

References: [Playwright CI](https://playwright.dev/docs/ci), [Node.js version archive](https://nodejs.org/en/download/archive/v26.15.0), [GitHub Actions security guidance](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions).

## Evidence and acceptance

Open the repository Actions tab, select the Quality gates run, inspect the job summary and download the artifact named `quality-evidence-<run-id>-<attempt>`. The artifact includes the manifest, per-gate logs, Vitest JUnit and V8 coverage, separate Playwright API/browser/advanced JUnit and HTML, and available browser failure traces/screenshots. Hidden files are excluded. Retention is 14 days subject to repository settings. Artifacts are not committed; use synthetic data only and inspect files before distributing them. Local Vitest coverage does not measure Playwright execution.

Require fresh reports on the intended commit. A failed setup may still upload partial results. Treat missing evidence as incomplete. Review branch protection and required checks separately in repository settings.

## Dependency controls

Each quality job runs the offline supply chain check before npm ci. This setup
step runs separately from the evidence gates. The Chromium job also runs `python3 scripts/test_supply_chain.py` against temporary fixtures. The separate Dependency audit
workflow checks the root lock every Wednesday at 06:23 UTC and on manual dispatch.
Investigate registry failures separately from advisories. Neither is a pass.
Dependabot is configured for weekly npm workspace and Actions proposals. Review
lockfile changes, peer compatibility, scripts and upstream action SHAs before merge.
Use [the maintainer checklist](SECURITY-REVIEW.md) for GitHub-side controls.

## Storybook

The full quality job separately runs [Storybook checks](STORYBOOK.md) and retains the Playwright JSON and axe evidence for 14 days.

## Domain policy verification

The full quality job runs ten coverage-gate regression checks with `python3 scripts/test_policy_coverage.py`. The evidence runner expects 378 Vitest executions including 90 release policy cases. Its policy-mutations gate independently inverts two rules in temporary copies. The coverage report must include every [policy module](DOMAIN-POLICIES.md) with 100% branch coverage. The Node replay and deliberate failures do not count as additional Vitest cases.
