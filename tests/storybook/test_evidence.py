import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from check import STATES, check_scans
from preview import MODULES, budget, inspect


class PreviewTests(unittest.TestCase):
    def test_recorded_vite_sizes(self):
        rows = [('assets/iframe-CcxWG9kv.js', 1_147_760, 332_650),
                ('assets/axe-sD7nwIC_.js', 656_430, 185_310),
                ('assets/DocsRenderer-VNB4F7I7.js', 681_020, 217_900)]
        self.assertEqual(len(budget(rows)['chunks']), 3)

    def test_strict_default(self):
        for name in ['assets/app-X.js', 'assets/axe-extra.js.map', 'other/iframe-1.js']:
            with self.subTest(name=name), self.assertRaises(ValueError):
                budget([(name, 500_001, 100_000)])

    def test_compressed_limit(self):
        with self.assertRaises(ValueError):
            budget([('assets/app.js', 450_000, 180_001)])

    def test_tools_have_individual_limits(self):
        for name, size in [('axe', 690_001), ('DocsRenderer', 720_001), ('iframe', 1_200_001)]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                budget([(f'assets/{name}-abc.js', size, 1)])

    def test_duplicate_exceptions(self):
        with self.assertRaisesRegex(ValueError, 'Multiple'):
            budget([(f'assets/axe-{i}.js', 610_000, 1) for i in range(2)])

    def test_combined_raw(self):
        with self.assertRaisesRegex(ValueError, 'Combined'):
            budget([(f'assets/{i}.js', 450_000, 100_000) for i in range(7)])

    def test_combined_gzip(self):
        with self.assertRaisesRegex(ValueError, 'Combined'):
            budget([(f'assets/{i}.js', 400_000, 160_000) for i in range(6)])

    def test_artifacts(self):
        with TemporaryDirectory() as tmp:
            site = Path(tmp)
            (site / 'assets').mkdir()
            evidence = site / 'qualification.json'
            evidence.write_text(json.dumps(dict.fromkeys(MODULES, True)))
            with self.assertRaisesRegex(ValueError, 'Missing preview assets'):
                inspect(site)
            (site / 'assets/example.js').write_bytes(b'export {};')
            self.assertEqual(inspect(site)['bytes'], 10)
            evidence.write_text('{}')
            with self.assertRaisesRegex(ValueError, 'Missing component'):
                inspect(site)


class ScanTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for state in STATES:
            (self.root / f'axe-{state}.json').write_text(json.dumps({
                'passes': [{'id': 'label'}], 'violations': [], 'incomplete': []}))
        self.sample = self.root / 'axe-pending.json'

    def test_success(self):
        check_scans(self.root)

    def test_missing(self):
        self.sample.unlink()
        with self.assertRaises(ValueError):
            check_scans(self.root)

    def test_duplicate(self):
        (self.root / 'another').mkdir()
        (self.root / 'another' / self.sample.name).write_text(self.sample.read_text())
        with self.assertRaises(ValueError):
            check_scans(self.root)

    def test_zero_checks(self):
        self.sample.write_text('{"passes":[],"violations":[],"incomplete":[]}')
        with self.assertRaises(ValueError):
            check_scans(self.root)

    def test_violation(self):
        self.sample.write_text('{"passes":[{}],"violations":[{}],"incomplete":[]}')
        with self.assertRaises(ValueError):
            check_scans(self.root)
