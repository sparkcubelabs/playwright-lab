"""Regression tests for the NFR-102 coverage gate."""
import unittest
from run_evidence import application_coverage, verify_policy_branches


class PolicyCoverage(unittest.TestCase):
    def setUp(self):
        self.files = {
            f'apps/backend/src/release/{name}.ts':
                {'branches': {'covered': 10, 'total': 10, 'pct': 100}}
            for name in ('access', 'defects', 'readiness', 'decision')
        }

    def test_all_modules(self):
        verify_policy_branches(self.files)

    def test_missing(self):
        for name in self.files:
            with self.subTest(name=name), self.assertRaises((KeyError, ValueError)):
                verify_policy_branches({k: v for k, v in self.files.items() if k != name})

    def test_empty(self):
        for name in self.files:
            self.files[name]['branches'].update(total=0, covered=0)
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'NFR-102'):
                verify_policy_branches(self.files)
            self.files[name]['branches'].update(total=10, covered=10)

    def test_rounded_percentage_cannot_mask_missed_branch(self):
        for name in self.files:
            self.files[name]['branches']['covered'] = 9
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'NFR-102'):
                verify_policy_branches(self.files)
            self.files[name]['branches']['covered'] = 10

    def test_below_floor(self):
        for name in self.files:
            self.files[name]['branches']['pct'] = 99
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'NFR-102'):
                verify_policy_branches(self.files)
            self.files[name]['branches']['pct'] = 100


class AppCoverage(unittest.TestCase):
    def setUp(self):
        self.data = {f"apps/{app}/src/index.ts": {
            name: dict(total=100, covered=95) for name in ("lines", "statements", "functions", "branches")
        } for app in ("backend", "frontend")}

    def test_exact_floor(self):
        self.assertEqual(application_coverage(self.data)["frontend"]["lines"]["pct"], 95)

    def test_missing_package(self):
        del self.data["apps/backend/src/index.ts"]
        with self.assertRaisesRegex(ValueError, "backend"):
            application_coverage(self.data)

    def test_each_gate(self):
        for path, metrics in self.data.items():
            for name in metrics:
                with self.subTest(path=path, name=name):
                    metrics[name].update(covered=94999, total=100000)
                    with self.assertRaisesRegex(ValueError, name):
                        application_coverage(self.data)
                    metrics[name].update(covered=95, total=100)

    def test_weighted_counts(self):
        self.data["apps/frontend/src/tiny.ts"] = {
            name: dict(total=1, covered=0) for name in ("lines", "statements", "functions", "branches")}
        with self.assertRaisesRegex(ValueError, "frontend"):
            application_coverage(self.data)

    def test_zero_denominator(self):
        self.data["apps/backend/src/index.ts"]["branches"] = dict(total=0, covered=0)
        with self.assertRaisesRegex(ValueError, "branches"):
            application_coverage(self.data)


if __name__ == '__main__':
    unittest.main()
