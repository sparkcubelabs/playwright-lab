#!/usr/bin/env python3
"""Opt-in Playwright repeatability and spec-order isolation check (NFR-002)."""

import json
import os
import subprocess
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

from run_evidence import ROOT, junit_counts, metadata, now, run_gate
from run_compatibility import identity

# Order is intentional: three parallel repetitions of each suite, followed by
# baseline browser spec files in reverse alphabetical order, in fresh processes.
CHECKS = (
    ("api-repeat", "api", "playwright.config.ts", 81, 3, 2, None),
    ("browser-repeat", "browser", "playwright.browser.config.ts", 54, 3, 2, None),
    ("advanced-repeat", "advanced", "playwright.advanced.config.ts", 18, 3, 2, None),
    ("reverse-tasks", "browser", "playwright.browser.config.ts", 9, 1, 1, "tasks.spec.ts"),
    ("reverse-states", "browser", "playwright.browser.config.ts", 8, 1, 1, "states-and-quality.spec.ts"),
    ("reverse-smoke", "browser", "playwright.browser.config.ts", 1, 1, 1, "browser-smoke.spec.ts"),
)


def command(config, repeat, workers, spec):
    args = ["npm", "exec", "--offline", "--", "playwright", "test",
            "--config", config, "--repeat-each", str(repeat), "--workers", str(workers),
            "--retries", "0", "--forbid-only", "--global-timeout", "300000"]
    if workers > 1:
        args.append("--fully-parallel")
    if spec:
        # Playwright positional filters are regexes matched against full file paths.
        args.append(r"/" + spec.replace(".", r"\.") + "$")
    return args


def verify_reports(directory, suite, expected):
    problems = []
    counts = None
    try:
        counts = junit_counts(directory / "reports" / suite / "junit.xml")
        if counts != {"total": expected, "passed": expected, "failed": 0, "skipped": 0}:
            problems.append(f"Expected {expected} passing executions; got {counts}")
    except (OSError, ET.ParseError) as exc:
        problems.append(f"Missing or invalid JUnit report ({exc})")
    html = directory / "reports" / suite / "html/index.html"
    if not html.is_file() or html.stat().st_size == 0:
        problems.append("Missing or empty HTML report")
    return counts, problems


def main():
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    run_dir = ROOT / "test-results" / "reliability" / run_id
    (run_dir / "logs").mkdir(parents=True, exist_ok=False)
    manifest_path = run_dir / "manifest.json"
    manifest = {"schema_version": 1, "run_id": run_id, "started_at": now(),
                "status": "RUNNING", "gates": [], "problems": [],
                "checks": {name: {"status": "NOT RUN", "expected": expected,
                                  "repeat_each": repeat, "workers": workers, "retries": 0,
                                  "spec": spec}
                           for name, _, _, expected, repeat, workers, spec in CHECKS}}

    def save():
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    save()
    try:
        start = identity()
        manifest["environment"] = metadata()
        if start["dirty"] or identity() != start or any(
            manifest["environment"][key] != value for key, value in start.items()
        ):
            raise ValueError("Reliability acceptance requires a stable, clean committed checkout")
        save()
        env = dict(os.environ, FORCE_COLOR="0", SPARKCUBE_EVIDENCE_DIR=str(run_dir))
        build = run_gate("build", ["npm", "run", "build", "--workspace",
                                 "@sparkcubelabs/frontend"], run_dir, env)
        manifest["gates"].append(build)
        save()
        if build["exit_code"] != 0:
            raise ValueError("Frontend build failed; reliability tests NOT RUN")
        for name, suite, config, expected, repeat, workers, spec in CHECKS:
            if identity() != start:
                raise ValueError("Commit, dirty status or lockfile changed during execution")
            directory = run_dir / name
            directory.mkdir(exist_ok=False)
            check = manifest["checks"][name]
            check["status"] = "RUNNING"
            save()
            gate = run_gate(name, command(config, repeat, workers, spec), run_dir,
                            dict(env, SPARKCUBE_EVIDENCE_DIR=str(directory)))
            manifest["gates"].append(gate)
            counts, problems = verify_reports(directory, suite, expected)
            check["counts"] = counts
            check["status"] = "PASS" if gate["exit_code"] == 0 and not problems else "FAIL"
            manifest["problems"].extend(f"{name}: {problem}" for problem in problems)
            if gate["exit_code"] != 0:
                manifest["problems"].append(f"{name}: command exit {gate['exit_code']}")
            save()
            # Collect every independent check, even after a failure, without retries.
        if identity() != start:
            manifest["problems"].append("Commit, dirty status or lockfile changed during execution")
        manifest["status"] = "PASS" if (
            not manifest["problems"] and len(manifest["gates"]) == len(CHECKS) + 1
            and all(gate["exit_code"] == 0 for gate in manifest["gates"])
            and all(check["status"] == "PASS" for check in manifest["checks"].values())
        ) else "FAIL"
    except KeyboardInterrupt:
        manifest["status"] = "INTERRUPTED"
        manifest["problems"].append("Interrupted; incomplete evidence")
    except (OSError, subprocess.SubprocessError, KeyError, ValueError, StopIteration) as exc:
        manifest["status"] = "FAIL"
        manifest["problems"].append(str(exc))
    finally:
        for check in manifest["checks"].values():
            if check["status"] == "RUNNING":
                check["status"] = "INCOMPLETE"
        manifest["finished_at"] = now()
        save()
        print(f"\nEvidence: {manifest_path.relative_to(ROOT)}")
        for gate in manifest["gates"]:
            print(f"  {gate['name']}: exit {gate['exit_code']}")
        for name, check in manifest["checks"].items():
            counts = check.get("counts") or {}
            print(f"  {name}: {check['status']} ({counts.get('passed', 'NOT VERIFIED')}/{check['expected']})")
        for problem in manifest["problems"]:
            print(f"  {problem}")
        print(f"RESULT: {manifest['status']}")
    return 0 if manifest["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
