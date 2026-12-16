# Cline local workflow

Follow the repository-wide [AGENTS.md](../AGENTS.md). Use the [AI workflow guide](../docs/AI-WORKFLOW.md) only for the current task.

- Use the user-approved local Ollama provider. Do not select a cloud provider, enable automatic approvals, change model/provider settings, or enable tools/MCP without explicit approval.
- In Plan mode, read only relevant files and propose at most five bullets. Do not write files, execute commands, install packages, or use the network without the applicable approval.
- For an approved supplied patch, apply it verbatim after checking the exact patch and scope. Stop rather than inventing a replacement if it does not apply.
- In Act mode use Background Exec for approved non-interactive commands. Record actual process exit codes. A tool response or model assertion alone is not validation.
- Do not retry a failed operation repeatedly, widen context to the entire repository, or generate the next milestone. Follow the completion format in AGENTS.md.
