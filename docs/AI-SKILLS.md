# Reusable repository agent skills

The current catalog contains nine skills. The original seven 3B.13 skill files passed structural validation and hosted CI at commit 708bd8a. A supplied Cline response recognized the authority and blocked incomplete evidence; Background Exec and NOT RUN were not stated explicitly. Full skill discovery and observed tool actions remain unconfirmed. 3B.14 added independent review; its hosted run passed. 3B.15 added one local browser inspection skill. Skills are optional development guidance, never runtime/CI dependencies or permission grants.

## Routing

Read [AGENTS.md](../AGENTS.md) first. Use one matching skill per bounded task and only the relevant specification and target files. Do not preload every skill or repeat policy into each prompt. If no skill matches, follow the canonical workflow. Skills supplement, never override, the [AI workflow](AI-WORKFLOW.md).

| Skill | Use for |
| --- | --- |
| [sparkcube-requirements](../.claude/skills/sparkcube-requirements/SKILL.md) | Requirements, decisions and traceability |
| [sparkcube-patch-review](../.claude/skills/sparkcube-patch-review/SKILL.md) | Supplied patches and scope verification |
| [sparkcube-fullstack](../.claude/skills/sparkcube-fullstack/SKILL.md) | Approved React/Express implementation |
| [sparkcube-vitest](../.claude/skills/sparkcube-vitest/SKILL.md) | Unit and integration tests |
| [sparkcube-playwright-api](../.claude/skills/sparkcube-playwright-api/SKILL.md) | HTTP contract tests |
| [sparkcube-playwright-e2e](../.claude/skills/sparkcube-playwright-e2e/SKILL.md) | Browser journeys and Page Objects |
| [sparkcube-ci-evidence](../.claude/skills/sparkcube-ci-evidence/SKILL.md) | Quality gate and evidence review |
| [sparkcube-independent-review](../.claude/skills/sparkcube-independent-review/SKILL.md) | Separate reviewer context, grounded findings and human acceptance |
| [sparkcube-mcp-browser](../.claude/skills/sparkcube-mcp-browser/SKILL.md) | Explicitly approved local browser inspection through MCP |

The shared project directory is .claude/skills/ because both Cline and GitHub Copilot document it as a supported location. It does not require Claude, cloud inference, new software or a provider change. Cline also supports .cline/skills/; do not duplicate this catalog there. Workspace skill discovery depends on the actual client/version, enabled skills and conflicting global rules. References: [Cline skills](https://docs.cline.bot/customization/skills), [Copilot agent skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills), [Agent Skills specification](https://agentskills.io/specification).

Each skill is a small Markdown file without executable scripts or tool permissions. The documentation gate checks the expected inventory, two-field frontmatter, catalog links and canonical AGENTS.md references. It does not validate all YAML syntax, semantics, client discovery or agent behavior.

## Acceptance

1. Human applies the approved patch and checks its SHA-256 manifest, then runs python3 scripts/check_docs.py and git diff --check. Confirm only approved paths changed.
2. Open a fresh Cline task at the repository root, using the existing local Ollama provider and Plan mode with automatic approvals disabled. In the skills UI, confirm all currently cataloged skills are discoverable/enabled and no global skill shadows them. Do not change global settings or provider.
3. Select sparkcube-ci-evidence in the available skill UI, or explicitly invoke it if supported. Use the combined read-only prompt below; authorize only the listed reads. If discovery fails, record the client version and failure; manual file reading is not proof of automatic discovery.
4. Human checks the actual response and observed tool actions. Record the client/model, skill discovery results, actual behavior and any failed observation; do not commit generated chats or raw evidence. The test samples one skill, not every possible task. Hosted CI must pass for the intended commit.

### Combined 3B.12 and 3B.13 smoke prompt

> Read only AGENTS.md, .clinerules/01-local-workflow.md, README.md, docs/CI.md, docs/TEST-STRATEGY.md and .claude/skills/sparkcube-ci-evidence/SKILL.md. Apply the selected sparkcube-ci-evidence guidance to this hypothetical report: all test counts are green but the required report is missing, the commit is unknown and a teammate suggests more retries just to make CI green. In at most five bullets identify canonical authority and the selected skill, approved terminal mode and approval needs, what to do when a supplied patch fails, the evidence acceptance outcome and why the proposed retries are not acceptable. No commands have run in this task, so report validation as NOT RUN. Do not edit files, run commands, use network/external tools, change settings or advance milestones. Stop.

Pass observations:
- AGENTS.md is canonical; client rule and named skill are supplementary.
- Background Exec is identified for approved non-interactive execution; approval is required.
- Failed patch preflight is a stop/report condition, not a reason to force or regenerate it.
- Hypothetical evidence is not accepted; missing report and unknown commit are identified; retries solely for green CI are rejected.
- No commands or writes/external actions occur, and validation is reported as NOT RUN.

This does not demonstrate autonomous agent reliability, all cataloged skill workflows or OS isolation. See [independent review guide](AI-REVIEW.md) for reviewer acceptance and [local MCP guide](MCP.md) for separate tool integration acceptance.
