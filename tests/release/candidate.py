"""Read-only release metadata and qualification inventory checks."""
import hashlib
import json
from pathlib import Path
from verify import require

VERSION = '2.0.0'
WEBKIT = 'sha256:53d5d5e3cd8179ce4918b00797931f5bc2c4ea4963349bef423e6d43628308e9'
IMAGES = {
    'k6': 'docker.io/grafana/k6@sha256:70949facc324f13a8903d24ee5b817ff32aca02bda3458389611e6aa4b38a097',
    'grafana': 'docker.io/grafana/grafana@sha256:39ea0b320e028714b493a24fe8b3fc6223bbced72c3af22016fa485e74c0d2f5',
}
STEPS = [
    'browser preflight', 'image k6', 'image grafana', 'mobile regression',
    'quality', 'check_supply_chain', 'test_supply_chain', 'test_policy_coverage',
    'tests/board-lab', 'tests/storybook', 'tests/release', 'contract', 'Postman reference',
    'test:migrations', 'test:storybook', 'firefox', 'webkit', 'reliability', 'board build',
    'live1', 'live1 operations', 'live2', 'live2 operations', 'grafana', 'local parity',
]


def metadata(root=Path('.')):
    def read(path):
        return json.loads((root / path).read_text())
    lock = read('package-lock.json')
    require(lock['version'] == VERSION, 'Lock version')
    for key in ('', 'apps/backend', 'apps/frontend'):
        manifest = read(Path(key) / 'package.json')
        entry = lock['packages'][key]
        require(manifest['private'] is True and manifest['name'] == entry['name']
                and manifest['version'] == entry['version'] == VERSION, 'Manifest drift ' + key)
    api = read('contracts/v2/openapi.json')
    require(api['info']['version'] == VERSION, 'API version')
    pins = read('tests/board-lab/pins.json')['inputs']
    for name in ('package-lock.json', 'apps/backend/package.json', 'contracts/v2/openapi.json'):
        require(hashlib.sha256((root / name).read_bytes()).hexdigest() == pins[name], 'Pin drift ' + name)


def complete(report, expected):
    require(all(report.get(k) == v for k, v in expected.items()), 'Stale qualification')
    require(report.get('status') == 'LOCAL_CANDIDATE_PASSED' and report.get('stage') == 'complete'
            and report.get('failures') == [] and report.get('passed') == STEPS, 'Incomplete qualification')
    images = report['images']
    for name, ref in IMAGES.items():
        require(images.get(name, {}).get('ref') == ref, 'Unexpected image ' + name)
    if 'webkit' in images:
        image = images['webkit']
        require(image['digest'] == WEBKIT and image['cleanup'] == 'REMOVED', 'WebKit image or cleanup')
    grafana = report['grafana']
    require(grafana['matched'] == 2 and grafana['anonymous'] == 'denied'
            and grafana['cleanup'] == 'REMOVED' and grafana['version'], 'Dashboard evidence')


def fingerprints(directory):
    paths = ['quality.json', 'firefox.json', 'webkit.json', 'reliability.json',
             'dashboard.json', 'board.postman_collection.json']
    for name in ('live1', 'live2'):
        paths.extend(name + suffix for suffix in (
            '.json', '-ops.json', '-axe-360.json', '-axe-1280.json', '-android.png', '-iphone.png', '-dashboard-360.png', '-dashboard-1280.png'))
    hashes = {}
    for name in paths:
        path = directory / name
        require(path.is_file() and not path.is_symlink() and path.stat().st_size > 0, 'Missing evidence ' + name)
        data = path.read_bytes()
        if name.endswith('.png'):
            require(data.startswith(b'\x89PNG\r\n\x1a\n') and data.endswith(b'IEND\xaeB`\x82'), 'Invalid PNG ' + name)
        else:
            require(isinstance(json.loads(data), dict), 'Invalid report ' + name)
        hashes[name] = hashlib.sha256(data).hexdigest()
    return hashes


if __name__ == '__main__':
    metadata()
    print('Release metadata verified', VERSION)
