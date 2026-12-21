---
name: sparkcube-playwright-api
description: Design or review Playwright APIRequestContext tests for the local Express Task Manager HTTP contract. Use for API status, payload, validation and state checks.
---

# Playwright API

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Read the relevant [requirements](../../../docs/REQUIREMENTS.md), [test strategy](../../../docs/TEST-STRATEGY.md), matrix rows and existing API fixtures.
2. For the Task Manager, use real HTTP through the existing fresh loopback server and APIRequestContext fixture; use synthetic data only. Do not depend on a running development server, production endpoint or previous test.
   For v2, distinguish [synthetic examples](../../../contracts/v2/README.md) from [live board checks](../../../tests/release/README.md). Never use a preview response as evidence of persisted changes.
3. Verify status, relevant headers/body and state effects, including RFC 9457 failures and atomic validation where specified. Assert non-empty expected results when necessary to avoid vacuous checks.
4. Reuse fixture lifecycle; ensure disposal and server cleanup on failure. Preserve approved identifiers and run npm run test:api and applicable static checks only with approval.
5. Report actual results and uncovered requirements; never count a mocked response as live API evidence.
