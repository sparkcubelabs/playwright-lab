---
name: sparkcube-fullstack
description: Plan or implement a small approved React TypeScript or Express change in the Task Manager. Use for application code changes, not scope expansion.
---

# Full-stack development

Follow [AGENTS.md](../../../AGENTS.md). This skill is task guidance, not authorization. Stay read-only unless the user approves specific actions.

1. Locate the affected contract in [requirements](../../../docs/REQUIREMENTS.md) and the approved boundaries in [architecture](../../../docs/ARCHITECTURE.md). Read only relevant existing source and tests.
2. Preserve strict TypeScript/ESM, workspace boundaries, API response/error shapes, server-side validation, accepted defaults and accessible UI behavior. Preserve the Task Manager’s in-memory boundary and the [board](../../../docs/BOARD.md) session, authorization and transaction boundaries. Obtain approval before adding dependencies or changing authentication or storage.
3. Plan the smallest change and affected tests before editing. Preserve existing behavior and unrelated files; never add a production test-reset endpoint.
4. For approved work, implement the agreed change, then run only authorized relevant typecheck, lint, formatting, build and test commands.
5. Report changed paths, original AC IDs and evidence. Stop on contract ambiguity, failed validation or unapproved scope.
