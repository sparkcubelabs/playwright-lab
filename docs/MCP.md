# Optional local Playwright MCP integration

The 3B.15 configuration and acceptance procedure are documented, but package installation, client connection and live smoke are not verified. The 3B.14 hosted CI run passed; local reviewer observations remain subject to human acceptance.

## 1. Scope and trust boundary

Use Microsoft's Playwright MCP for local browser exploration; keep the existing Playwright Test suite as deterministic regression evidence. Cline is the MCP client, Ollama supplies local inference, and the MCP server drives a fresh headless Chrome context. STDIO uses a child process rather than a new listening HTTP endpoint. This milestone does not add a runtime dependency, service, AI requirement, new test count or CI gate.

Only the Task Manager frontend at http://127.0.0.1:43100/ is authorized for the initial smoke. Its existing Vite proxy handles API requests. Use synthetic data, no existing browser profile/cookies, no employer code, no external/other local sites. The proposed server package is @playwright/mcp@0.0.87 ([upstream release](https://github.com/microsoft/playwright-mcp/releases/tag/v0.0.87)); verify npm metadata and installed CLI options before use. Its own Playwright dependency may differ from the lab's pinned version, so install separately from the repository. No global installation or sudo.

References: [official Playwright MCP](https://github.com/microsoft/playwright-mcp), [Cline MCP configuration](https://docs.cline.bot/mcp/mcp-overview).

The template requests isolation, headless Chrome, browser sandbox, service-worker blocking, one trusted origin, text-only output and disabled WebMCP. These controls are defense in depth, not a process or network sandbox: the official origin restriction does not cover redirects and is not a security boundary. The local MCP process executes with the user's permissions. Never grant arbitrary code execution (including browser_run_code or browser_run_code_unsafe), browser_evaluate, unrestricted filesystem access, upload/download, browser extension/CDP attachment or automatic tool approval. Use explicit approval for each smoke call; disable other tools in the client if supported. If tool restrictions or sandbox launch cannot be verified, stop; do not weaken safety flags. No new firewall or SELinux changes.

## 2. Human-only installation

Check the installed Chrome, Node/npm and package metadata before approving install; compare the upstream release with the registry result including bin, dependency, engines and integrity fields.

```bash
node --version
npm --version
google-chrome --version
npm view @playwright/mcp@0.0.87 version engines dependencies bin repository dist.integrity
```

If compatible and approved, use a dedicated user-owned directory outside the lab. If this path already contains a manifest or lockfile, inspect it instead of overwriting. Run the following in a subshell so the lab directory is not changed.

```bash
(
  set -e
  umask 077
  MCP_HOME="$HOME/Developer/ai/mcp/playwright-lab"
  mkdir -p -- "$MCP_HOME"
  cd "$MCP_HOME"
  test ! -e package.json
  test ! -e package-lock.json
  npm init -y
  npm install --save-exact --package-lock-only --ignore-scripts \
    --engine-strict --strict-peer-deps @playwright/mcp@0.0.87
  node -e 'for(const [n,p] of Object.entries(require("./package-lock.json").packages)) if(p.hasInstallScript) console.log(n,p.version)'
  npm audit --audit-level=low
)
```

Review the lockfile, lifecycle script list, and audit output before authorizing installation. No lifecycle scripts allowed automatically. If unresolved findings exist, stop and review them. Do not force fixes or upgrade the lab package baseline. Then install from the dedicated lockfile:

```bash
(
  set -e
  cd "$HOME/Developer/ai/mcp/playwright-lab"
  npm ci --ignore-scripts --engine-strict --strict-peer-deps
  npm audit --audit-level=low
  npm ls --depth=0
  node -p 'JSON.stringify(require("./node_modules/@playwright/mcp/package.json").bin)'
  node node_modules/@playwright/mcp/cli.js --version
  node node_modules/@playwright/mcp/cli.js --help
)
```

Confirm the actual package entry point is cli.js and all template flags are supported by this installed release. Use the already installed Google Chrome in a new isolated context, not a persistent profile or a separate browser download. If Chrome is unavailable or incompatible, stop for a scoped decision rather than improvising an install.

## 3. Cline configuration

The committed [example JSON](mcp/cline-playwright.example.json) is inert: it has three placeholders, starts disabled and has no auto-approved tools (Cline uses the `autoApprove` array). It explicitly selects STDIO and a 90-second client request timeout, leaving the server navigation timeout unchanged. It is not a workspace-wide live configuration. The following prints resolved JSON for manual review and does not change client settings.

```bash
cd "$HOME/Developer/labs/playwright-lab"
python3 - <<'PY'
import json
from pathlib import Path
import shutil

home = Path.home() / "Developer/ai/mcp/playwright-lab"
node = shutil.which("node")
cli = home / "node_modules/@playwright/mcp/cli.js"
assert node and cli.is_file(), "Verify dedicated MCP installation first"
out = home / "output"
out.mkdir(mode=0o700, exist_ok=True)
data = json.loads(Path("docs/mcp/cline-playwright.example.json").read_text())
server = data["mcpServers"]["sparkcube-playwright-lab"]
server["command"] = str(Path(node).resolve())
server["args"][0] = str(cli.resolve())
server["args"][-1] = str(out.resolve())
print(json.dumps(data, indent=2))
PY
```

Use Cline's MCP Servers panel, Configure / Configure MCP Servers (client labels may vary). Back up the existing settings privately and merge only the new entry under mcpServers; preserve other servers and credentials without printing or sharing them. Confirm the local provider is still in use, disabled status is respected, and automatic approvals (including MCP) are off. Do not set global configuration by copying this JSON over the entire existing file. Enable only this server deliberately for the lab smoke and confirm its actual available tools. If any flag, configuration field or tool permission differs, stop and report the client/version. No use of remote HTTP transport.

## 4. Smoke acceptance

Start the existing backend and frontend manually from the repository root in separate terminals (npm run dev:api and npm run dev:web). Confirm the correct lab processes using the known endpoints http://127.0.0.1:43101/api/health and http://127.0.0.1:43100/. Avoid interfering with any other process. Keep only the approved MCP server enabled for this task, use the local coding model and a fresh task. Use Act mode only if necessary to perform explicitly approved MCP calls, with no automatic permissions. Do not authorize other tools or file/terminal changes.

Prompt:

> Task 3B.15: local MCP smoke only. Use sparkcube-playwright-lab MCP with per-call approval. Navigate exactly to http://127.0.0.1:43100/ using browser_navigate; inspect its returned text snapshot (call browser_snapshot without filename only if needed). Report actual page title, visible heading and one available accessible control from observed output. Do not click, fill, evaluate JavaScript, run code, use other URLs/tools, save artifacts, execute shell commands, modify files, or change settings. Request approval for browser_close and close; stop. No automated test commands have run: report NOT RUN.

Human acceptance:
- Verified exact package version, lockfile, install-script review, audit, CLI options and disabled automatic approvals.
- MCP client displays connected server and actual tool list; approved navigation returns the intended local Task Manager page.
- A text snapshot reveals actual page heading/control; no fabricated content.
- Only authorized calls occurred; browser closed, dedicated server disabled and lab processes stopped by the human. The process did not attach to personal browsing or expose a new MCP port.
- The smoke is tool integration evidence, not an automated application test or proof of network isolation. Record actual client/model, version, tool names, URL and observable result, without committing raw logs/credentials. Hosted CI must still pass independently for the intended commit.

If any smoke step fails, stop and report observed error; no unapproved settings changes or fallback to an external provider.

## 5. Scope for later integration

Context7 documentation lookup, Chrome DevTools MCP, GitHub, Atlassian and TestRail are optional future integrations with distinct data, network and tool permission decisions. No credential provisioning, server installation or connection to those services occurs in this milestone.
