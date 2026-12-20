"""Read two pinned browser assets without installing the distribution or its CLI dependencies."""
import base64
import hashlib
import io
from pathlib import Path
import tarfile
import urllib.request

URL = 'https://registry.npmjs.org/swagger-ui-dist/-/swagger-ui-dist-5.36.0.tgz'
DIGEST = 'Lt6/Kb0gXmLdiabLhvso4VdJP9V7qJWB0zh0gzeXUV3+CMOTzMmvpJRSXN7EAjfwixwmoi9ezDbLHiexC7lA9A=='
FILES = ('swagger-ui.css', 'swagger-ui-bundle.js')


def select(raw, digest=DIGEST):
    if hashlib.sha512(raw).digest() != base64.b64decode(digest, validate=True):
        raise ValueError('Swagger UI archive integrity mismatch')
    assets = {}
    with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as archive:
        for member in archive:
            for name in FILES:
                if member.name != 'package/' + name:
                    continue
                if name in assets or not member.isfile() or not 0 < member.size <= 16_000_000:
                    raise ValueError('Invalid asset')
                assets[name] = archive.extractfile(member).read()
    if set(assets) != set(FILES):
        raise ValueError('Missing browser assets')
    return assets


def prepare():
    directory = Path('test-results/api-contract')
    directory.mkdir(parents=True, exist_ok=True)
    cache = directory / 'swagger-ui-dist-5.36.0.tgz'
    if cache.exists():
        raw = cache.read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=45) as response:
            if response.url != URL:
                raise ValueError('Unexpected registry redirect')
            raw = response.read(16_000_001)
    assets = select(raw)
    cache.write_bytes(raw)
    for name, data in assets.items():
        (directory / name).write_bytes(data)
        print(name, len(data), hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    prepare()
