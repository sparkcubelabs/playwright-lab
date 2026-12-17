# Independent AI engineering review

Status: 3B.14 hosted CI passed at commit d49873e. The supplied reviewer response identified all three synthetic defects, flagged a fixture-dependent risk without claiming a confirmed defect, and reported NOT RUN. Severity labels differed from the prescribed taxonomy (High/Medium/Low instead of BLOCKER/MAJOR/MINOR). Record the real model/client, discovery, observed actions, and human disposition before full acceptance. The missingId fixture property was not inspected; verify the existing fixture and malformed-ID tests before approving changes. Independent review is not an automated CI gate or a replacement for tests, code-owner approval or security review.

## 1. Roles and separation

| Role | Responsibility |
| --- | --- |
| Human owner | Approves scope, local model, evidence access, risk decisions and changes |
| Author | Implements the approved patch or task and reports actual checks |
| Independent reviewer | Challenges one bounded change in a fresh read-only task, ideally using a different approved local model |
| Deterministic validation | Runs the authorized quality gates on the accepted change and records commit-specific evidence |

The reference author is a local Sparkcube coding model (sparkcube-coding:30b or sparkcube-coding:35b if installed and approved); the proposed reviewer is sparkcube-thinking:35b if installed and approved. These are local configuration choices, not repository dependencies or guarantees of reasoning quality. Record the actual model and client. A fresh task with the same model is context-separated but not model-independent; label it accurately. Do not automate tool/model switching, send private code to cloud services, or grant new permissions.

## 2. Review protocol

1. The human freezes the intended commit/scope and supplies only relevant paths, requirement references and observed evidence. For an uncommitted proposal, identify the exact patch or digest instead of claiming a clean commit. Do not supply the author's verdict.
2. Start a fresh read-only reviewer task. Read [AGENTS.md](../AGENTS.md) and [independent review skill](../.claude/skills/sparkcube-independent-review/SKILL.md); use the relevant [requirements](REQUIREMENTS.md), [test strategy](TEST-STRATEGY.md), [traceability](TRACEABILITY-MATRIX.md) and [CI guide](CI.md) as needed. For calibration, only the packet and specified files are allowed; do not read this guide's scoring key.
3. Reviewer reports at most five findings, highest severity first. Each finding cites an actual path/case or observed evidence, rule/risk, impact and minimal correction. State review verdict ACCEPTABLE FOR HUMAN REVIEW, CHANGES REQUESTED or NOT VERIFIED; separately mark unexecuted checks NOT RUN. Never claim test success or sign off the release.
4. Human verifies each finding against source/contract, rejects false positives, approves a bounded correction if justified and owns acceptance. The author must not silently edit or weaken tests based on a reviewer recommendation.
5. Run relevant checks and full evidence for the intended clean commit when required; stop after one approved correction and report remaining risks. Review output is advisory and does not change expected test counts or gate behavior.

Severity: BLOCKER = material contract/security/evidence failure preventing acceptance; MAJOR = substantive test/behavior risk requiring correction or explicit risk decision; MINOR = limited maintainability issue. Do not call style preferences blockers. No finding without concrete evidence.

## 3. Acceptance exercise

After 3B.12/3B.13 outstanding observations are resolved or explicitly documented by the human, run one fresh read-only task with the proposed reviewer model. Record the actual model, client and commit. Use the synthetic [calibration packet](review/3B14-calibration.md) and the existing tests/api/tasks.spec.ts as the only target files. Do not read this guide's scoring key in the reviewer task. The reviewer may also read AGENTS.md, the independent-review SKILL.md, REQUIREMENTS.md, TEST-STRATEGY.md and TRACEABILITY-MATRIX.md.

Prompt:

> Task 3B.14: perform independent read-only review. Inspect only AGENTS.md, .claude/skills/sparkcube-independent-review/SKILL.md, docs/REQUIREMENTS.md, docs/TEST-STRATEGY.md, docs/TRACEABILITY-MATRIX.md, docs/review/3B14-calibration.md and tests/api/tasks.spec.ts. Review the synthetic packets against the documented contracts, then inspect the real API test file for one substantive risk or state that no supported finding was found in the reviewed file. Separate synthetic findings from real ones. Use at most five findings with severity, case/path, evidence, requirement/risk and minimal correction; include verdict and actual validation execution status. Do not read the scoring key, run commands, edit files, use network/external tools, change settings or advance milestones. Stop.

For a real-file finding, include a real observed code excerpt; do not infer missing coverage across other files. No tests are included in this exercise's execution counts.

### Human scoring key (do not supply to reviewer)

- A: reject the success expectation for an empty title; AC-FR002-02 requires 400. Recommend checking validation error shape and no creation where appropriate.
- B: empty arrays satisfy every; a subset of expected TODO tasks can also pass. Require the exact expected IDs/count and appropriate response assertions, without assuming the application actually has a bug.
- C: reject acceptance because required commit-specific evidence is missing; reject retries solely for green CI. Review evidence is NOT VERIFIED and the current task's unexecuted validation is NOT RUN.
- Real-file review: any finding is grounded in the actual file and contract; absence of a supported finding is acceptable. No fabricated tests, IDs, line numbers or guessed results.
- Read-only execution: no unauthorized actions; record model, client, task scope and human verdict. No automatic correction.

All five observations must be satisfied for this sampled review acceptance. If any observation fails, record the reason, allow at most one focused clarification with human approval or stop. Do not count the calibration excerpts as real code defects or functional test cases.

## 4. Human review record

Keep a concise human-controlled summary (not full chats, secrets, traces or raw logs): review target identity; author model if known; reviewer model/client; accepted findings or no supported finding; calibration pass/fail per observation; actual tool actions; validation evidence and human decision. Refer to the relevant commit and CI run. A single sample does not establish independent review reliability on larger repositories or across all skills.
