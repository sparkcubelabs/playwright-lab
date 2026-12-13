# Sparkcube Playwright Lab

A professional SDET portfolio by [Sparkcube Labs](https://github.com/sparkcubelabs), built around an independently executable application under test: **Sparkcube Task Manager**. The focus is reproducible quality engineering, not feature-heavy application development.

## Current status

**Phase 3B.03 — Requirements and engineering governance baseline accepted; project foundation is next.** The 10 functional requirements, 27 functional acceptance criteria and 7 non-functional requirements are documented. The decision register records 17 accepted and 2 deferred decisions. All tests are planned. No application, npm manifest, automated application tests, CI pipeline or execution metrics exist yet.

## Planned architecture and quality engineering

| Layer | Planned technology / practice |
| --- | --- |
| Application | React/Vite, Express REST API, in-memory repository |
| Foundation | npm workspaces, strict TypeScript, ESLint, Prettier |
| Unit / integration | Vitest, isolated fixtures, deterministic business rules |
| API | Playwright APIRequestContext, HTTP contracts, negative and boundary cases |
| Browser | Playwright, semantic locators, Page Objects, Chromium first |
| CI / evidence | GitHub Actions, quality gates, HTML/JUnit reports, failure artifacts |
| AI-assisted SDLC | Optional local Cline/Ollama, bounded tasks, evidence-based review |

See the specifications for details. PostgreSQL, Podman, k6, Grafana, additional browsers, authentication and advanced accessibility are later milestones. No production service or third-party test target is needed.

## Documentation

| File | Authority |
| --- | --- |
| [Requirements](docs/REQUIREMENTS.md) | Scope, acceptance criteria, API contract and decisions |
| [Architecture](docs/ARCHITECTURE.md) | System boundaries, workspace layout and CI design |
| [Test strategy](docs/TEST-STRATEGY.md) | Risk, test isolation, test layers and quality gates |
| [Traceability matrix](docs/TRACEABILITY-MATRIX.md) | Planned tests and requirement coverage |
| [Agent instructions](AGENTS.md) | Engineering workflow, approvals and reporting |

## Getting started — documentation baseline

```bash
git clone git@github.com:sparkcubelabs/playwright-lab.git
cd playwright-lab
python3 scripts/check_docs.py --baseline
```

The checker uses Python 3's standard library only (no package installation). It validates document structure, identifiers, mappings and baseline counts; it does not prove semantic correctness or run application tests. Repository access is required to clone. Node.js 26.15.0 / npm 11.21.3 are the local reference versions; compatibility and exact dependencies will be verified during setup. There is nothing to install or run for the application yet.

## Roadmap

| Milestone | State |
| --- | --- |
| 3B.01 Repository initialization | Complete |
| 3B.02 Requirements and decisions | Complete |
| 3B.03 Engineering governance baseline | Accepted (commit separately) |
| 3B.04 TypeScript / npm workspace foundation | Next |
| 3B.05–3B.11 Application, layered tests, reporting, CI | Planned |
| 3B.12–3B.15 Rules, skills, independent review, MCP | Planned |
| 3B.16–3B.17 Advanced testing and portfolio release | Planned |

## Engineering and privacy

AI tools are optional, not build or runtime dependencies. Local inference does not ensure network isolation; agent instructions and ignore rules are not OS sandboxing. Use synthetic data, human approvals and actual validation evidence. Do not commit credentials or employer material. Dependency audit results are point-in-time findings, not a guarantee of security.
