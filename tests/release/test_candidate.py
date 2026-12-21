import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import candidate as c
import webkit_host
from verify import counts


class ReleaseGate(unittest.TestCase):
    def setUp(self):
        self.expected = dict(commit='a' * 40, tree='b' * 40, lockfile_sha256='c' * 64)
        images = {key: dict(ref=ref) for key, ref in c.IMAGES.items()}
        images['webkit'] = dict(digest=c.WEBKIT, cleanup='REMOVED')
        self.report = dict(**self.expected, status='LOCAL_CANDIDATE_PASSED', stage='complete',
                           passed=c.STEPS.copy(), failures=[], images=images,
                           grafana=dict(version='test', matched=2, anonymous='denied', cleanup='REMOVED'))

    def test_complete(self):
        c.complete(self.report, self.expected)

    def test_native_webkit(self):
        del self.report['images']['webkit']
        c.complete(self.report, self.expected)

    def test_every_step_required(self):
        for step in c.STEPS:
            with self.subTest(step=step), self.assertRaises(ValueError):
                c.complete(dict(self.report, passed=[s for s in c.STEPS if s != step]), self.expected)

    def test_no_duplicates(self):
        with self.assertRaises(ValueError):
            c.complete(dict(self.report, passed=c.STEPS + ['quality']), self.expected)

    def test_stale(self):
        for key in self.expected:
            with self.subTest(key=key), self.assertRaises(ValueError):
                c.complete(dict(self.report, **{key: 'stale'}), self.expected)

    def test_failures_override_status(self):
        with self.assertRaises(ValueError):
            c.complete(dict(self.report, failures=['audit']), self.expected)

    def test_webkit_cleanup(self):
        self.report['images']['webkit']['cleanup'] = 'UNVERIFIED'
        with self.assertRaises(ValueError):
            c.complete(self.report, self.expected)

    def test_grafana_access(self):
        self.report['grafana']['anonymous'] = 'allowed'
        with self.assertRaises(ValueError):
            c.complete(self.report, self.expected)

    def test_image_change(self):
        for key in c.IMAGES:
            with self.subTest(key=key), self.assertRaises(ValueError):
                with patch.dict(self.report['images'][key], ref='latest'):
                    c.complete(self.report, self.expected)

    def test_webkit_digest_before_launch(self):
        host = dict(host=dict(security=dict(rootless=True), arch='amd64', os='linux'))
        image = dict(Id='a'*64, Os='linux', Architecture='amd64', Digest='sha256:'+'1'*64)
        with patch.object(webkit_host, 'pod', side_effect=[json.dumps(host), json.dumps([image])]):
            with self.assertRaisesRegex(ValueError, 'digest'):
                webkit_host.select_image('1.66.0', False)

    def test_boolean_counts(self):
        with self.assertRaises(ValueError):
            counts(dict(total=1, passed=True, skipped=0, failed=0), 1)

    def test_missing_evidence(self):
        with TemporaryDirectory() as name, self.assertRaisesRegex(ValueError, 'Missing evidence'):
            c.fingerprints(Path(name))

    def test_fingerprints(self):
        with TemporaryDirectory() as name:
            folder = Path(name)
            names = ['quality', 'firefox', 'webkit', 'reliability', 'dashboard', 'board.postman_collection']
            for trial in ['live1', 'live2']:
                names.extend(trial + suffix for suffix in ['', '-ops', '-axe-360', '-axe-1280'])
                for device in ['android', 'iphone', 'dashboard-360', 'dashboard-1280']:
                    (folder / f'{trial}-{device}.png').write_bytes(b'\x89PNG\r\n\x1a\nIEND\xaeB`\x82')
            for key in names:
                (folder / (key + '.json')).write_text('{}')
            original = c.fingerprints(folder)
            self.assertEqual(len(original), 22)
            (folder / 'quality.json').write_text('{"changed":true}')
            self.assertNotEqual(c.fingerprints(folder), original)
            (folder / 'live1-android.png').write_bytes(b'truncated')
            with self.assertRaisesRegex(ValueError, 'PNG'):
                c.fingerprints(folder)
