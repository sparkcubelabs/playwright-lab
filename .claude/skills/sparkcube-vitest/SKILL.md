---
name: sparkcube-vitest
description: Design or review isolated Vitest unit and integration tests. Use for validation, domain, statistics, service and repository behavior.
---

# Vitest

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Read the relevant [test strategy](../../../docs/TEST-STRATEGY.md), [requirements](../../../docs/REQUIREMENTS.md), matrix rows and target implementation. Choose the smallest meaningful layer.
2. Cover the approved positive, negative and boundary behavior, assert observable outcomes and check failed writes do not mutate state where relevant.
3. Use a fresh repository/service per test and controlled clocks/IDs when needed. Do not depend on execution order, sleeps or real external services.
4. Preserve meaningful assertions and test IDs. For approved edits, use the existing test layout and run the relevant npm run test:unit or npm run test:integration plus approved static gates.
5. Report test evidence, untested paths and limitations. Vitest coverage is not total coverage across the Playwright suites.
