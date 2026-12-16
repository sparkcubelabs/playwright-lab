---
name: sparkcube-requirements
description: Review requirements and traceability for approved Task Manager changes. Use for FR, AC, NFR, API contract or decision reviews.
---

# Requirements

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Read only the affected rows in [requirements](../../../docs/REQUIREMENTS.md), [traceability](../../../docs/TRACEABILITY-MATRIX.md) and, when needed, [architecture](../../../docs/ARCHITECTURE.md).
2. Map each requested behavior to its existing FR/AC/NFR and decision IDs. Separate documented requirements from proposed changes.
3. Identify ambiguous inputs, missing negative or boundary cases, conflicting constraints and absent mappings. Do not invent IDs or silently approve new behavior.
4. Recommend the smallest correction and appropriate test layer; preserve existing IDs and distinguish PLANNED from IMPLEMENTED. An implemented test is not a passed test.
5. For read-only work, report at most five findings with paths or IDs, evidence and approval blockers; stop. For approved edits, use the documentation gate and scoped diff only if authorized.
