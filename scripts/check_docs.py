#!/usr/bin/env python3
"""Check the documentation's table structure and traceability; not application tests."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DOCS = (
    "README.md", "AGENTS.md", "docs/REQUIREMENTS.md", "docs/ARCHITECTURE.md",
    "docs/TEST-STRATEGY.md", "docs/TRACEABILITY-MATRIX.md",
)
AI_RULE_DOCS = (
    "docs/CI.md", "docs/RELEASE.md", "docs/AI-WORKFLOW.md", "docs/AI-REVIEW.md",
    "docs/review/3B14-calibration.md", "docs/MCP.md",
    "docs/mcp/cline-playwright.example.json",
    ".clinerules/01-local-workflow.md", ".github/copilot-instructions.md",
)

SKILLS_ROOT = ".claude/skills"
SKILL_NAMES = (
    "sparkcube-requirements", "sparkcube-patch-review", "sparkcube-fullstack",
    "sparkcube-vitest", "sparkcube-playwright-api", "sparkcube-playwright-e2e",
    "sparkcube-ci-evidence", "sparkcube-independent-review", "sparkcube-mcp-browser",
)
SKILL_DOCS = ("docs/AI-SKILLS.md",) + tuple(
    f"{SKILLS_ROOT}/{name}/SKILL.md" for name in SKILL_NAMES
)


def rows(text):
    """Return Markdown table rows from the repository's simple pipe-table format."""
    return [
        [cell.strip() for cell in line.strip().strip("|").split("|")]
        for line in text.splitlines() if line.strip().startswith("|")
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", action="store_true", help="Check the 3B.02 snapshot")
    args = parser.parse_args()
    errors = []

    def check(condition, message):
        if not condition:
            errors.append(message)

    def unique(values, label):
        duplicates = [value for value, count in Counter(values).items() if count > 1]
        check(not duplicates, f"Duplicate {label}: {', '.join(duplicates)}")
        return set(values)

    try:
        required = DOCS if args.baseline else DOCS + AI_RULE_DOCS + SKILL_DOCS
        texts = {name: (ROOT / name).read_text(encoding="utf-8") for name in required}
    except (OSError, UnicodeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1

    for name, text in texts.items():
        for target in re.findall(r"\[[^\]\n]+\]\(([^)\n]+)\)", text):
            if "://" not in target and not target.startswith("#"):
                relative = target.split("#", 1)[0]
                check((ROOT / name).parent.joinpath(relative).is_file(),
                      f"{name}: missing relative link target {target}")

    if not args.baseline:
        for adapter in AI_RULE_DOCS[-2:]:
            check("[AGENTS.md](../AGENTS.md)" in texts[adapter],
                  f"{adapter}: missing canonical AGENTS.md reference")

        try:
            template = json.loads(texts["docs/mcp/cline-playwright.example.json"])
            expected_template = {"mcpServers": {"sparkcube-playwright-lab": {
                "type": "stdio", "command": "__NODE_ABSOLUTE_PATH__",
                "args": ["__PLAYWRIGHT_MCP_CLI_ABSOLUTE_PATH__", "--browser", "chrome",
                         "--headless", "--isolated", "--sandbox", "--block-service-workers",
                         "--allowed-origins", "http://127.0.0.1:43100",
                         "--image-responses", "omit", "--no-webmcp", "--output-dir",
                         "__MCP_OUTPUT_ABSOLUTE_PATH__"],
                "disabled": True, "autoApprove": [], "timeout": 90,
            }}}
            # Strict comparison checks the inert example, not any live client configuration.
            check(type(template) is dict and template == expected_template
                  and template["mcpServers"]["sparkcube-playwright-lab"]["disabled"] is True,
                  "MCP template differs from approved disabled, manual-approval local example")
        except (ValueError, KeyError, TypeError):
            errors.append("Invalid MCP example JSON")

        inventory = ROOT / SKILLS_ROOT
        actual = {entry.name for entry in inventory.iterdir()}
        check(actual == set(SKILL_NAMES),
              f"Unexpected skill inventory: {sorted(actual ^ set(SKILL_NAMES))}")
        catalog = texts["docs/AI-SKILLS.md"]
        check("[AI skills](docs/AI-SKILLS.md)" in texts["AGENTS.md"],
              "AGENTS.md: missing skill catalog reference")
        check("[AI skills](docs/AI-SKILLS.md)" in texts["README.md"],
              "README.md: missing skill catalog reference")
        for skill in SKILL_NAMES:
            path = f"{SKILLS_ROOT}/{skill}/SKILL.md"
            text = texts[path]
            # Deliberately validate only this repository's simple two-field format.
            header = re.match(r"\A---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n", text)
            check(bool(header), f"{path}: invalid two-field frontmatter")
            if header:
                name, description = header.groups()
                check(name == skill and 1 <= len(name) <= 64
                      and re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name),
                      f"{path}: invalid or mismatched skill name")
                check(1 <= len(description.strip()) <= 1024,
                      f"{path}: invalid description length")
                check(bool(text[header.end():].strip()), f"{path}: empty instructions")
            check("[AGENTS.md](../../../AGENTS.md)" in text,
                  f"{path}: missing canonical AGENTS.md reference")
            check(f"[{skill}](../{path})" in catalog,
                  f"{path}: missing catalog link")

    requirements = texts["docs/REQUIREMENTS.md"]
    frs = unique(re.findall(r"^### (FR-\d{3}):", requirements, re.M), "FR")
    req_rows = rows(requirements)
    ac_rows = [r for r in req_rows if r[0].startswith("AC-FR")]
    acs = unique([r[0] for r in ac_rows], "AC")
    owners = {}
    current_fr = None
    for line in requirements.splitlines():
        heading = re.match(r"^### (FR-\d{3}):", line)
        if heading:
            current_fr = heading[1]
        match = re.match(r"^\|\s*(AC-FR(\d{3})-\d{2})\s*\|", line)
        if match:
            owner = f"FR-{match[2]}"
            check(owner == current_fr, f"{match[1]} is in the wrong FR section")
            owners[match[1]] = owner
    check(set(owners) == acs, "Invalid AC identifier format")
    check(set(owners.values()) == frs, "Every FR must have at least one AC")
    check(all(len(r) == 2 and r[1] for r in ac_rows), "Malformed or empty AC row")
    nfr_rows = [r for r in req_rows if r[0].startswith("NFR-")]
    nfrs = unique([r[0] for r in nfr_rows], "NFR")
    check(all(len(r) == 3 and all(r) and re.fullmatch(r"NFR-\d{3}", r[0])
              for r in nfr_rows), "Malformed NFR row")
    decisions = [r for r in req_rows if r[0].startswith("D-")]
    unique([r[0] for r in decisions], "decision")
    decision_status = Counter(r[1] for r in decisions if len(r) == 3)
    check(all(len(r) == 3 and all(r) and re.fullmatch(r"D-(?:[A-Z]+-)*\d{3}", r[0])
              and r[1] in {"ACCEPTED", "DEFERRED", "PENDING APPROVAL"}
              for r in decisions), "Malformed decision row or status")

    matrix = rows(texts["docs/TRACEABILITY-MATRIX.md"])
    functional = [r for r in matrix if r[0].startswith("FR-")]
    other = [r for r in matrix if r[0].startswith("NFR-") or r[0] == "API contract"]
    for row in matrix:
        if row[0] in {"FR ID", "Reference"} or all(re.fullmatch(r":?-{3,}:?", cell) for cell in row):
            continue
        check(row in functional or row in other, f"Unrecognized matrix reference: {row[0]}")
    ids, mapped_acs, mapped_nfrs, statuses = [], set(), set(), []
    for r in functional:
        if len(r) != 6 or not all(r):
            errors.append(f"Malformed functional matrix row: {r}")
            continue
        fr, ac, tc, layer, _, status = r
        ids.append(tc)
        statuses.append(status)
        mapped_acs.add(ac)
        check(owners.get(ac) == fr, f"{tc}: unknown AC or incorrect FR mapping")
        check(re.fullmatch(r"TC-(E2E|API|UNIT|INT)-FR\d{3}-\d{2}", tc)
              and tc.startswith(f"TC-{layer}-{fr.replace('-', '')}-"),
              f"{tc}: invalid ID, layer or FR")
        check(status in {"PLANNED", "IMPLEMENTED"}, f"{tc}: invalid test status")
    for r in other:
        if len(r) != 4 or not all(r):
            errors.append(f"Malformed verification row: {r}")
            continue
        ref, ident, _, status = r
        ids.append(ident)
        statuses.append(status)
        if ref.startswith("NFR-"):
            mapped_nfrs.add(ref)
            check(re.fullmatch(r"(?:CHECK|TC-(?:E2E|API|UNIT|INT))-NFR\d{3}-\d{2}", ident)
                  and f"-{ref.replace('-', '')}-" in ident, f"{ident}: incorrect NFR ID")
        else:
            check(re.fullmatch(r"TC-API-CONTRACT-\d{2}", ident), f"{ident}: invalid API ID")
        if ident.startswith("TC-"):
            check(status in {"PLANNED", "IMPLEMENTED"}, f"{ident}: invalid test status")
    unique(ids, "verification ID")
    check(mapped_acs == acs, f"AC mapping mismatch: missing {sorted(acs - mapped_acs)}, unknown {sorted(mapped_acs - acs)}")
    check(mapped_nfrs == nfrs, f"NFR mapping mismatch: missing {sorted(nfrs - mapped_nfrs)}, unknown {sorted(mapped_nfrs - nfrs)}")
    tests = sum(i.startswith("TC-") for i in ids)
    checks = sum(i.startswith("CHECK-") for i in ids)
    check(tests + checks == len(ids), "Unclassified verification ID")

    counts = (len(frs), len(acs), len(nfrs), len(decisions), len(functional), tests, checks)
    if args.baseline:
        check(counts == (10, 27, 7, 19, 37, 49, 5), f"Unexpected baseline counts: {counts}")
        check(decision_status == {"ACCEPTED": 17, "DEFERRED": 2}, "Unexpected baseline decision states")
        check(all(s in {"PLANNED", "PLANNED (deferred)"} for s in statuses), "Baseline must remain planned")
        for path in ("apps", "tests", "package.json", "package-lock.json", ".github/workflows"):
            check(not (ROOT / path).exists(), f"Unexpected pre-implementation path: {path}")
    print(f"FR: {counts[0]} | AC: {counts[1]} | NFR: {counts[2]} | Decisions: {counts[3]}")
    print("Decision states: " + ", ".join(f"{k}={v}" for k, v in sorted(decision_status.items())))
    print(f"Functional test IDs: {counts[4]} | All test IDs: {tests} | Non-test checks: {checks} | Total IDs: {len(ids)}")
    print(f"Mapped ACs: {len(mapped_acs)}/{len(acs)} | Mapped NFRs: {len(mapped_nfrs)}/{len(nfrs)}")
    if errors:
        for error in errors:
            print(f"FAIL: {error}", file=sys.stderr)
        return 1
    if not args.baseline:
        print("PASS: AI rule files, canonical references and documentation links (not agent behavior).")
        print(f"PASS: {len(SKILL_NAMES)} skill files, metadata and catalog links (not client discovery or behavior).")
        print("PASS: inert MCP example configuration (not installation, client connection or tool execution).")
    print("PASS: documentation structure and traceability (not semantic or application validation).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
