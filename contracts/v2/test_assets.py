import base64
import hashlib
import io
import tarfile
import unittest
from assets import FILES, select


def archive(names, linked=False):
    data = io.BytesIO()
    with tarfile.open(fileobj=data, mode='w:gz') as tar:
        for name in names:
            info = tarfile.TarInfo('package/' + name)
            if linked:
                info.type = tarfile.SYMTYPE
                info.linkname = '../other'
            else:
                info.size = 1
            tar.addfile(info, io.BytesIO(b'x'))
    raw = data.getvalue()
    return raw, base64.b64encode(hashlib.sha512(raw).digest()).decode()


class BrowserAssets(unittest.TestCase):
    def test_only_selected(self):
        self.assertEqual(select(*archive((*FILES, '../other', 'index.js'))), dict.fromkeys(FILES, b'x'))

    def test_wrong_digest(self):
        with self.assertRaisesRegex(ValueError, 'integrity'):
            select(archive(FILES)[0])

    def test_missing(self):
        with self.assertRaisesRegex(ValueError, 'Missing'):
            select(*archive(FILES[:1]))

    def test_duplicate(self):
        with self.assertRaisesRegex(ValueError, 'Invalid'):
            select(*archive((*FILES, FILES[0])))

    def test_symlink(self):
        with self.assertRaisesRegex(ValueError, 'Invalid'):
            select(*archive(FILES, linked=True))
