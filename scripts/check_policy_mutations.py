"""Replay the same assertion bodies on isolated TypeScript copies with Node's test runner."""
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'apps/backend/src/release'
TEST = ROOT / 'tests/unit/release-policy.test.ts'
MUTATIONS = [
    ('defects', 'defect.claimant !== scope.actorId', 'defect.claimant === scope.actorId',
     'TC-UNIT-FR104-02 rejects a different developer submitting a fix'),
    ('readiness', "defect.state !== 'verified'", "defect.state === 'verified'",
     'TC-UNIT-FR105-01 open blocking=true'),
]


def run(folder, mutation=None):
    for path in MODULES.glob('*.ts'):
        text = path.read_text().replace(".js'", ".ts'")
        if mutation and path.stem == mutation[0]:
            _, old, new, _ = mutation
            if text.count(old) != 1:
                raise ValueError(f'Expected exactly one mutation site in {path.name}')
            text = text.replace(old, new)
        (folder / path.name).write_text(text)
    text = TEST.read_text().replace("from 'vitest'", "from 'node:test'")
    text = text.replace('../../apps/backend/src/release/', './').replace(".js'", ".ts'")
    (folder / 'policy.test.ts').write_text(text)
    result = subprocess.run(['node', '--test', '--test-reporter=tap', 'policy.test.ts'],
                            cwd=folder, text=True, capture_output=True, timeout=60)
    if mutation is None:
        if result.returncode or not re.search(r'^# pass 90$', result.stdout, re.M):
            raise SystemExit(result.stdout + result.stderr)
        print('Baseline: 90 passed')
    else:
        pattern = r'^not ok \d+ - ' + re.escape(mutation[3]) + r'\s*$'
        failure = re.search(pattern, result.stdout, re.M)
        details = re.split(r'^(?:not )?ok \d+ - ', result.stdout[failure.end():], maxsplit=1,
                           flags=re.M)[0] if failure else ''
        if result.returncode != 1 or 'ERR_ASSERTION' not in details:
            raise SystemExit(f'Expected specific assertion failure for {mutation[0]}\n' +
                             result.stdout + result.stderr)
        print('Detected inversion:', mutation[3])


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='release-policy-') as tmp:
        folder = Path(tmp)
        (folder / 'package.json').write_text('{"type":"module"}')
        run(folder)
        for mutation in MUTATIONS:
            run(folder, mutation)
