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
