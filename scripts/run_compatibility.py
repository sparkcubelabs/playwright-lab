#!/usr/bin/env python3
"""Run the same baseline E2E cases on one additional browser and retain evidence."""

import argparse
import hashlib
import json
import os
import platform
import subprocess
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

from run_evidence import ROOT, junit_counts, now, package_version, read_command, run_gate

EXPECTED = {"total": 18, "passed": 18, "failed": 0, "skipped": 0}


def verify_reports(run_dir):
    counts, problems = None, []
    try:
        counts = junit_counts(run_dir / "reports" / "junit.xml")
        if counts != EXPECTED:
            problems.append(f"Expected {EXPECTED}; got {counts}")
    except (OSError, ET.ParseError) as exc:
        problems.append(f"Missing or invalid JUnit report ({exc})")
    html = run_dir / "reports" / "html" / "index.html"
    if not html.is_file() or html.stat().st_size == 0:
        problems.append("Missing or empty HTML report")
    return counts, problems


def identity():
    return {
        "commit": read_command("git", "rev-parse", "HEAD"),
        "dirty": bool(read_command("git", "status", "--porcelain")),
        "lockfile_sha256": hashlib.sha256((ROOT / "package-lock.json").read_bytes()).hexdigest(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("browser", choices=("firefox", "webkit"))
    browser = parser.parse_args().browser
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    run_dir = ROOT / "test-results" / "compatibility" / browser / run_id
    (run_dir / "logs").mkdir(parents=True, exist_ok=False)
    env = dict(os.environ, SPARKCUBE_EVIDENCE_DIR=str(run_dir), FORCE_COLOR="0")
    manifest = {"schema_version": 1, "browser": browser, "run_id": run_id,
                "started_at": now(), "status": "RUNNING", "gates": [], "problems": []}
    target = run_dir / "manifest.json"

    def save():
        target.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    save()
    try:
        start = identity()
        browsers = json.loads(
            (ROOT / "node_modules/playwright-core/browsers.json").read_text(encoding="utf-8")
        )["browsers"]
        manifest["environment"] = {
            **start,
            "platform": {"system": platform.system(), "machine": platform.machine()},
            "node": read_command("node", "--version"),
            "npm": read_command("npm", "--version"),
            "python": platform.python_version(),
            "playwright": package_version("@playwright/test"),
            "browser_target": next(entry for entry in browsers if entry["name"] == browser),
        }
        save()
        expected_commit = os.environ.get("GITHUB_SHA")
        if expected_commit and (start["dirty"] or start["commit"] != expected_commit):
            raise ValueError("CI requires a clean checkout of GITHUB_SHA")
        build = run_gate("build", ["npm", "run", "build", "--workspace",
                                 "@sparkcubelabs/frontend"], run_dir, env)
        manifest["gates"].append(build)
        save()
        if build["exit_code"] == 0:
            manifest["gates"].append(run_gate(
                "browser", ["npm", "exec", "--offline", "--", "playwright", "test",
                            "--config", "playwright.compatibility.config.ts",
                            "--project", browser], run_dir, env))
            save()
        else:
            manifest["problems"].append("Build failed; browser tests NOT RUN")
        manifest["tests"], problems = verify_reports(run_dir)
        manifest["problems"].extend(problems)
        if identity() != start:
            manifest["problems"].append("Commit, dirty status or lockfile changed during execution")
        manifest["status"] = "PASS" if (
            not manifest["problems"] and len(manifest["gates"]) == 2
            and all(gate["exit_code"] == 0 for gate in manifest["gates"])
        ) else "FAIL"
    except KeyboardInterrupt:
        manifest["status"] = "INTERRUPTED"
        manifest["problems"].append("Run interrupted; incomplete evidence")
    except (OSError, subprocess.SubprocessError, KeyError, ValueError, StopIteration) as exc:
        manifest["status"] = "FAIL"
        manifest["problems"].append(str(exc))
    finally:
        manifest["finished_at"] = now()
        save()
        print(f"\nEvidence: {target.relative_to(ROOT)}")
        for gate in manifest["gates"]:
            print(f"  {gate['name']}: exit {gate['exit_code']}")
        for problem in manifest["problems"]:
            print(f"  {problem}")
        print(f"RESULT: {manifest['status']}")
        if summary := os.environ.get("GITHUB_STEP_SUMMARY"):
            counts = manifest.get("tests") or {}
            with Path(summary).open("a", encoding="utf-8") as handle:
                handle.write(f"## {browser} compatibility: {manifest['status']}\n\n")
                handle.write(f"Commit: `{manifest.get('environment', {}).get('commit', 'NOT VERIFIED')}`\n\n")
                handle.write("| Gate | Exit code |\n|---|---:|\n")
                for gate in manifest["gates"]:
                    handle.write(f"| {gate['name']} | {gate['exit_code']} |\n")
                handle.write("\n| Passed | Total | Failed | Skipped |\n|---:|---:|---:|---:|\n")
                handle.write("| " + " | ".join(str(counts.get(key, "NOT VERIFIED")) for key in
                                              ("passed", "total", "failed", "skipped")) + " |\n")
    return 0 if manifest["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
