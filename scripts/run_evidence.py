#!/usr/bin/env python3
"""Run the complete local quality gate and retain run-specific evidence."""

import hashlib
import json
import os
import platform
import subprocess
import sys
import time
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GATES = (
    ("docs", ["npm", "run", "docs:check"]),
    ("policy-mutations", [sys.executable, "scripts/check_policy_mutations.py"]),
    ("typecheck", ["npm", "run", "typecheck"]),
    ("lint", ["npm", "run", "lint"]),
    ("format", ["npm", "run", "format:check"]),
    ("build", ["npm", "run", "build"]),
    ("vitest", ["npm", "run", "test:coverage"]),
    ("api", ["npm", "run", "test:api"]),
    ("browser", ["npm", "run", "test:browser"]),
    ("advanced", ["npm", "run", "test:advanced"]),
    ("audit", ["npm", "audit"]),
)
EXPECTED = {"vitest": 240, "api": 27, "browser": 18, "advanced": 15}


def now():
    return datetime.now(timezone.utc).isoformat()


def read_command(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True).strip()


def package_version(name):
    path = ROOT / "node_modules" / name / "package.json"
    return json.loads(path.read_text(encoding="utf-8"))["version"]


def metadata():
    return {
        "commit": read_command("git", "rev-parse", "HEAD"),
        "dirty": bool(read_command("git", "status", "--porcelain")),
        "lockfile_sha256": hashlib.sha256((ROOT / "package-lock.json").read_bytes()).hexdigest(),
        "platform": {"system": platform.system(), "machine": platform.machine()},
        "node": read_command("node", "--version"),
        "npm": read_command("npm", "--version"),
        "python": platform.python_version(),
        "packages": {name: package_version(name) for name in (
            "vitest", "@vitest/coverage-v8", "@playwright/test", "@axe-core/playwright",
            "pg", "@types/pg", "node-pg-migrate",
            "typescript", "vite", "jsdom", "@testing-library/react", "@testing-library/dom"
        )},
        "chromium_target": next(
            browser for browser in json.loads(
                (ROOT / "node_modules/playwright-core/browsers.json").read_text(encoding="utf-8")
            )["browsers"] if browser["name"] == "chromium"
        ),
    }


def run_gate(name, command, run_dir, env):
    log = run_dir / "logs" / f"{name}.log"
    print(f"\n=== {name}: {' '.join(command)} ===", flush=True)
    started = time.monotonic()
    error = None
    try:
        with log.open("w", encoding="utf-8") as handle:
            with subprocess.Popen(command, cwd=ROOT, env=env, stdout=subprocess.PIPE,
                                  stderr=subprocess.STDOUT, text=True, errors="replace") as process:
                for line in process.stdout:
                    print(line, end="", flush=True)
                    handle.write(line)
                code = process.wait()
    except OSError as exc:
        code = 127
        error = str(exc)
        with log.open("a", encoding="utf-8") as handle:
            handle.write(f"\n{error}\n")
    return {"name": name, "command": command, "exit_code": code,
            "duration_seconds": round(time.monotonic() - started, 3),
            "log": str(log.relative_to(run_dir)), "error": error}


def junit_counts(path):
    root = ET.parse(path).getroot()
    cases = list(root.iter("testcase"))
    failed = sum(case.find("failure") is not None or case.find("error") is not None for case in cases)
    skipped = sum(case.find("skipped") is not None for case in cases)
    return {"total": len(cases), "passed": len(cases) - failed - skipped,
            "failed": failed, "skipped": skipped}


def validate_coverage_metrics(metrics):
    for metric in ("lines", "statements", "functions", "branches"):
        entry = metrics[metric]
        total, covered = entry["total"], entry["covered"]
        if not isinstance(total, int) or not isinstance(covered, int) or not 0 <= covered <= total:
            raise ValueError(f"Invalid coverage counts for {metric}")
        if not isinstance(entry["pct"], (int, float)) or not 0 <= entry["pct"] <= 100:
            raise ValueError(f"Invalid coverage percentage for {metric}")


def application_coverage(files):
    packages = {}
    for app in ("backend", "frontend"):
        group = [data for path, data in files.items() if path.startswith(f"apps/{app}/src/")]
        metrics = {}
        for name in ("lines", "statements", "functions", "branches"):
            total = sum(data[name]["total"] for data in group)
            covered = sum(data[name]["covered"] for data in group)
            if total <= 0 or covered * 100 < total * 95:
                raise ValueError(f"NFR-101: {app} {name} below 95% or missing ({covered}/{total})")
            metrics[name] = dict(total=total, covered=covered, pct=round(100 * covered / total, 4))
        packages[app] = metrics
    return packages


def verify_policy_branches(files):
    for name in ("access", "defects", "readiness", "decision"):
        relative = f"apps/backend/src/release/{name}.ts"
        branches = files[relative]["branches"]
        if (branches["total"] <= 0 or branches["covered"] != branches["total"]
                or branches["pct"] != 100):
            raise ValueError(f"NFR-102 requires 100% branch coverage for {relative}")


def verify_reports(run_dir):
    counts, problems = {}, []
    for suite, expected in EXPECTED.items():
        try:
            result = junit_counts(run_dir / "reports" / suite / "junit.xml")
            counts[suite] = result
            if result != {"total": expected, "passed": expected, "failed": 0, "skipped": 0}:
                problems.append(f"{suite}: expected {expected} passing tests; got {result}")
        except (OSError, ET.ParseError) as exc:
            problems.append(f"{suite}: missing or invalid JUnit report ({exc})")
    for relative in ("reports/api/html/index.html", "reports/browser/html/index.html",
                     "reports/advanced/html/index.html",
                     "reports/vitest/coverage/index.html", "reports/vitest/coverage/lcov.info"):
        path = run_dir / relative
        if not path.is_file() or path.stat().st_size == 0:
            problems.append(f"Missing or empty artifact: {relative}")
    coverage = None
    coverage_files = {}
    try:
        path = run_dir / "reports/vitest/coverage/coverage-summary.json"
        summary = json.loads(path.read_text(encoding="utf-8"))
        coverage = summary["total"]
        validate_coverage_metrics(coverage)
        if coverage["lines"]["total"] == 0:
            raise ValueError("Coverage contains no application lines")
        for raw_path, metrics in summary.items():
            if raw_path == "total":
                continue
            relative = (ROOT / raw_path).resolve().relative_to(ROOT).as_posix()
            if relative in coverage_files:
                raise ValueError(f"Duplicate coverage source: {relative}")
            validate_coverage_metrics(metrics)
            coverage_files[relative] = metrics
        expected_files = {
            file.relative_to(ROOT).as_posix()
            for workspace in ("backend", "frontend")
            for file in (ROOT / "apps" / workspace / "src").rglob("*")
            if file.is_file() and file.suffix in {".ts", ".tsx"}
            and not file.name.endswith(".d.ts")
        }
        if set(coverage_files) != expected_files:
            raise ValueError(f"Coverage source inventory differs: {sorted(set(coverage_files) ^ expected_files)}")
        application_coverage(coverage_files)
        verify_policy_branches(coverage_files)
        for relative in ("apps/backend/src/app.ts", "apps/frontend/src/api.ts", "apps/frontend/src/App.tsx"):
            if coverage_files[relative]["lines"]["covered"] <= 0:
                raise ValueError(f"Targeted coverage missing for {relative}")
    except (OSError, KeyError, TypeError, ValueError) as exc:
        problems.append(f"Missing or invalid coverage summary ({exc})")
        coverage = None
        coverage_files = {}
    return counts, coverage, coverage_files, problems


def main():
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    run_dir = ROOT / "test-results" / "evidence" / run_id
    (run_dir / "logs").mkdir(parents=True, exist_ok=False)
    env = dict(os.environ, SPARKCUBE_EVIDENCE_DIR=str(run_dir), FORCE_COLOR="0")
    manifest = {"schema_version": 1, "run_id": run_id, "started_at": now(),
                "status": "RUNNING", "gates": [], "problems": []}
    target = run_dir / "manifest.json"

    def save():
        target.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    save()
    try:
        manifest["environment"] = metadata()
        save()
        for name, command in GATES:
            manifest["gates"].append(run_gate(name, command, run_dir, env))
            save()
        counts, coverage, coverage_files, problems = verify_reports(run_dir)
        manifest["tests"] = counts
        manifest["coverage"] = coverage
        manifest["coverage_files"] = coverage_files
        manifest["applications"] = application_coverage(coverage_files) if coverage_files else {}
        manifest["problems"].extend(problems)
        if (read_command("git", "rev-parse", "HEAD") != manifest["environment"]["commit"]
                or hashlib.sha256((ROOT / "package-lock.json").read_bytes()).hexdigest()
                != manifest["environment"]["lockfile_sha256"]):
            manifest["problems"].append("Git HEAD or lockfile changed during execution")
        manifest["status"] = "PASS" if not manifest["problems"] and all(
            gate["exit_code"] == 0 for gate in manifest["gates"]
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
    return 0 if manifest["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
