---
name: sparkcube-independent-review
description: Independently challenge one approved change or test file using requirement, risk and evidence review. Use in a fresh read-only reviewer task, including synthetic calibration.
---

# Independent review

Follow [AGENTS.md](../../../AGENTS.md). Use a separate reviewer context and, where approved and available, a different local model than the author. Do not copy the author's conclusion into the reviewer prompt.

1. Establish exact review scope, artifact or commit identity, applicable requirement/decision IDs and available evidence. Separate synthetic examples from actual repository findings.
2. Check contract correctness, negative and boundary behavior, assertion strength, isolation, failure handling and evidence integrity; prioritize concrete defects over style.
3. For each finding, give severity, path or case ID, observable evidence, violated rule or risk and the smallest correction. Do not invent line numbers, claims or defects. If no finding is supported, say none found in the reviewed scope.
4. Distinguish review verdict from execution status. Missing evidence is NOT VERIFIED, unexecuted commands are NOT RUN, and an observed failed gate is FAIL. No automatic edits, commands, remote access, settings changes or release approval.
5. Return at most five findings and a brief verdict; stop. The human decides whether to approve a correction and rerun deterministic checks.

Use [independent review guide](../../../docs/AI-REVIEW.md) for normal reviews; for calibration do not read its human scoring key before submitting the response.
