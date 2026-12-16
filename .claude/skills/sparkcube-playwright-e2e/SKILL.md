---
name: sparkcube-playwright-e2e
description: Design or review Playwright Chromium browser tests, Page Objects and visible UI states. Use for user journeys, locators, accessibility and browser failures.
---

# Playwright E2E

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Read relevant [requirements](../../../docs/REQUIREMENTS.md), [test strategy](../../../docs/TEST-STRATEGY.md), traceability rows and the existing fixtures/Page Object.
2. Use isolated synthetic data, fresh test-scoped app/server fixtures and the approved Chromium configuration. Prefer role/name, labels and web-first assertions; keep Page Objects small.
3. Use real backend interactions for core journeys and targeted interception only for specified loading/error UI. Label mocked evidence accurately.
4. No arbitrary sleeps, forced clicks, weakened assertions or retries to hide instability. Do not expand browser targets, install browsers or alter runner settings without approval.
5. For approved edits, run the relevant static gates and npm run test:browser only if authorized; report actual results, skipped or unrun checks and diagnostic artifact locations.
