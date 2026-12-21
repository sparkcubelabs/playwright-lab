---
name: sparkcube-ci-evidence
description: Review local evidence or GitHub Actions quality results for an intended commit. Use for gate acceptance, test counts, reports, audit and coverage interpretation.
---

# CI evidence

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Read [CI guide](../../../docs/CI.md) and [test strategy](../../../docs/TEST-STRATEGY.md); inspect only the evidence paths or supplied results authorized by the user.
2. Check exact commit and clean-tree identity, the eleven standard gate exit codes in `scripts/run_evidence.py`, manifest status and expected suite sizes for the approved scope. Separate missing evidence from failure. For v2 release review, compare the [local qualification](../../../tests/release/README.md) with the quality and two compatibility manifests for the same main commit. Check the workflow attempt and artifact identity.
3. Compare actual passed, failed and skipped results; review audit findings, coverage scope and artifact upload/download separately. Vitest coverage excludes Playwright execution; audits are point-in-time.
4. Do not rerun workflows, modify expectations, enable retries, download artifacts or access a remote without approval. Missing reports or failed gates block acceptance; do not infer a pass.
5. Report PASS/FAIL/NOT VERIFIED with cited paths or supplied evidence. No commands were run unless observed. Stop before any release, commit, push or subsequent milestone.
