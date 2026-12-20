"""Regression checks using disposable copies of the three manifests and lock."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SupplyChainTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for name in ("package.json", "package-lock.json", "apps/backend/package.json",
                     "apps/frontend/package.json"):
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, self.root / name)
        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)

    def verify(self, error=None):
        result = subprocess.run([sys.executable, ROOT / "scripts/check_supply_chain.py"],
                                cwd=self.root, text=True, capture_output=True)
        if error is None:
            self.assertEqual(result.returncode, 0, result.stderr)
        else:
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(error, result.stderr)

    def test_baseline(self):
        self.verify()

    def test_invalid_packages(self):
        path = self.root / "package-lock.json"
        original = path.read_text()
        for field, value, message in [
            ("resolved", "https://example.invalid/a.tgz", "dependency source"),
            ("integrity", "sha512-bad", "SHA-512"),
            ("hasInstallScript", True, "lifecycle scripts"),
            ("license", "", "missing license"),
        ]:
            with self.subTest(field=field):
                lock = json.loads(original)
                lock["packages"]["node_modules/typescript"][field] = value
                path.write_text(json.dumps(lock))
                self.verify(message)

    def bundle_fixture(self):
        path = self.root / "package-lock.json"
        data = json.loads(path.read_text())
        data["packages"].update(json.loads((ROOT / "scripts/oxide_bundle.json").read_text()))
        return path, data

    def test_pinned_bundle(self):
        path, data = self.bundle_fixture()
        path.write_text(json.dumps(data))
        self.verify()

    def test_changed_bundle(self):
        parent = "node_modules/@tailwindcss/oxide-wasm32-wasi"
        child = parent + "/node_modules/tslib"
        for key, field, value in [
            (parent, "integrity", "sha512-bad"),
            (parent, "resolved", "https://example.invalid/a.tgz"),
            (parent, "bundleDependencies", []),
            (child, "inBundle", 1),
            (child, "version", "0.0.0"),
            (child, "hasInstallScript", True),
            (child, "link", True),
            (child, "resolved", "https://example.invalid/a.tgz"),
            (child, "license", ""),
        ]:
            with self.subTest(key=key, field=field):
                path, data = self.bundle_fixture()
                data["packages"][key][field] = value
                path.write_text(json.dumps(data))
                self.verify("review oxide bundle")

    def test_incomplete_or_expanded_bundle(self):
        parent = "node_modules/@tailwindcss/oxide-wasm32-wasi"
        child = parent + "/node_modules/tslib"
        for key in (parent, child, "extra"):
            with self.subTest(key=key):
                path, data = self.bundle_fixture()
                packages = data["packages"]
                if key == "extra":
                    packages[parent + "/node_modules/extra"] = packages[child]
                else:
                    del packages[key]
                path.write_text(json.dumps(data))
                self.verify("review oxide bundle")

    def test_unrelated_bundle_marker(self):
        path, data = self.bundle_fixture()
        data["packages"]["node_modules/typescript"]["inBundle"] = True
        path.write_text(json.dumps(data))
        self.verify("unexpected bundle marker")

    def esbuild_fixture(self):
        path = self.root / "package-lock.json"
        data = json.loads((ROOT / "package-lock.json").read_text())
        data["packages"].update(json.loads((ROOT / "scripts/esbuild_lock.json").read_text()))
        return path, data

    def test_reviewed_esbuild_family(self):
        path, data = self.esbuild_fixture()
        path.write_text(json.dumps(data))
        self.verify()

    def test_esbuild_record_changes(self):
        parent = "node_modules/esbuild"
        native = "node_modules/@esbuild/linux-x64"
        for key, field, value in [
            (parent, "version", "0.28.3"),
            (parent, "integrity", "sha512-" + "A" * 86 + "=="),
            (parent, "hasInstallScript", False),
            (parent, "hasInstallScript", 1),
            (parent, "optionalDependencies", {}),
            (native, "resolved", "https://example.invalid/replaced.tgz"),
            (native, "cpu", ["arm64"]),
            (native, "hasInstallScript", True),
            (native, "license", ""),
        ]:
            with self.subTest(key=key, field=field, value=value):
                path, data = self.esbuild_fixture()
                data["packages"][key][field] = value
                path.write_text(json.dumps(data))
                self.verify("review esbuild lock records")

    def test_esbuild_membership(self):
        for key in ["node_modules/esbuild", "node_modules/@esbuild/linux-x64",
                    "node_modules/@esbuild/extra", "node_modules/nested/node_modules/esbuild",
                    "node_modules/alias"]:
            with self.subTest(key=key):
                path, data = self.esbuild_fixture()
                packages = data["packages"]
                if key in packages:
                    del packages[key]
                else:
                    packages[key] = dict(packages["node_modules/esbuild"], name="esbuild")
                path.write_text(json.dumps(data))
                self.verify("review esbuild lock records")

    def test_storybook_requires_reviewed_esbuild(self):
        path, data = self.esbuild_fixture()
        packages = data["packages"]
        for key in json.loads((ROOT / "scripts/esbuild_lock.json").read_text()):
            del packages[key]
        packages.setdefault("node_modules/storybook", {"version": "11.0.7"})
        path.write_text(json.dumps(data))
        self.verify("review esbuild lock records")

    def test_esbuild_does_not_permit_other_hooks(self):
        path, data = self.esbuild_fixture()
        data["packages"]["node_modules/typescript"]["hasInstallScript"] = True
        path.write_text(json.dumps(data))
        self.verify("review lifecycle scripts")

    def test_tracked_credentials(self):
        (self.root / ".env").touch()
        subprocess.run(["git", "add", "-f", ".env"], cwd=self.root, check=True)
        self.verify("sensitive tracked path")

    def test_publishable_workspace(self):
        path = self.root / "apps/frontend/package.json"
        data = json.loads(path.read_text())
        data["private"] = False
        path.write_text(json.dumps(data))
        self.verify("publishing")


if __name__ == "__main__":
    unittest.main()
