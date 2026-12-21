import os
import unittest
from unittest.mock import patch, Mock
from pathlib import Path
import tempfile
import json
import webkit_host as host


class WebkitTests(unittest.TestCase):
    def test_loopback(self):
        value='ws://127.0.0.1:8080/'+'a'*32
        self.assertEqual(value,host.valid_endpoint(value))

    def test_reject_invalid(self):
        for value in ('ws://example.invalid:8080/'+'a'*32,'ws://127.0.0.1:8080/',
                      'ws://127.0.0.1:70000/'+'a'*32,'ws://127.0.0.1:2000/short'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                host.valid_endpoint(value)

    def test_version_drift(self):
        with tempfile.TemporaryDirectory() as name:
            root=Path(name)
            folder=root/'node_modules/playwright-core'
            folder.mkdir(parents=True)
            (folder/'package.json').write_text('{"version":"1.0.0"}')
            (root/'package-lock.json').write_text(json.dumps({'packages':{'node_modules/playwright-core':{'version':'1.66.0'}}}))
            with self.assertRaisesRegex(ValueError,'lock mismatch'):
                host.version(root)

    def test_startup_error_still_removes_only_created_container(self):
        cid='1'*64
        with tempfile.TemporaryDirectory() as name:
            root=Path(name)
            (root/'node_modules/playwright-core').mkdir(parents=True)
            with patch('builtins.print'),patch.object(host.Path,'cwd',return_value=root),patch.object(host,'version'),patch.object(
                host,'select_image',return_value=dict(id='image',tag='test',digest='test')),patch.object(
                host,'pod',side_effect=[cid,'','']) as pod,patch.object(host,'ready',side_effect=RuntimeError('test startup')),patch.object(
                host.subprocess,'run',return_value=Mock(returncode=1)):
                report={'images':{}}
                with self.assertRaisesRegex(RuntimeError,'test startup'):
                    with host.webkit(report):
                        self.fail()
                pod.assert_called_with('rm','--force','--volumes',cid)
                self.assertEqual(report['images']['webkit']['cleanup'],'REMOVED')
                self.assertNotIn(host.ENDPOINT,os.environ)

class ArchiveTests(unittest.TestCase):
    def test_failed_preflight_creates_unique_evidence(self):
        import run
        import sys
        import zipfile
        before={'commit':'a'*40,'tree':'b'*40,'lockfile_sha256':'c'*64}
        with tempfile.TemporaryDirectory() as name:
            folder=Path(name)
            stale=folder/'release-local-old.zip'
            stale.write_bytes(b'old run')
            with patch('builtins.print'),patch.object(host.Path,'cwd',return_value=run.HERE.parents[1]),patch.object(
                run,'root',folder),patch.object(run,'identity',return_value=before),patch.object(
                sys,'argv',['run.py','--copy-to',str(folder)]),patch.object(run.subprocess,'run',
                side_effect=run.subprocess.CalledProcessError(1,['node','preflight.mjs'])) as cmd:
                self.assertEqual(run.main(),1)
                cmd.assert_called_once()
            self.assertEqual(stale.read_bytes(),b'old run')
            exports=list(folder.glob('playwright-lab-v2.0.0-*.zip'))
            self.assertEqual(len(exports),1)
            with zipfile.ZipFile(exports[0]) as z:
                summary=json.loads(z.read('summary.json'))
                self.assertEqual(summary['status'],'REVIEW')
                self.assertEqual(summary['commit'],before['commit'])
                self.assertEqual(summary['failures'],['browser preflight'])
