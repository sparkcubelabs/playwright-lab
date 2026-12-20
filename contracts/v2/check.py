"""Run the contract suite and reject skipped, missing or warning-producing Node tests."""
import json
import os
from pathlib import Path
import subprocess
import sys
from assets import prepare

root = Path('contracts/v2')
out = Path('test-results/api-contract')
out.mkdir(parents=True, exist_ok=True)
report = out / 'summary.json'
subprocess.run([sys.executable, '-B', '-m', 'unittest', 'discover', '-s', str(root)], check=True)
prepare()
if '--serve' in sys.argv:
    os.execvp('node', ['node', str(root/'preview.mjs')])
report.unlink(missing_ok=True)
counts = {}
for name, count in [('contract', 57), ('runtime', 52)]:
    result = subprocess.run(['node', '--test', '--test-reporter=tap', root/f'{name}.test.mjs'],
                            env={**os.environ, 'LAB_406_HTTP':'1'}, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=100)
    text = result.stdout
    (out/f'{name}.tap').write_text(text)
    if result.returncode or 'Warning:' in text or any(
        f'# {key} {n}' not in text.splitlines()
        for key, n in [('tests',count), ('pass',count), ('fail',0), ('cancelled',0), ('skipped',0), ('todo',0)]
    ):
        print(text)
        sys.exit(f'Incomplete or failed {name} suite')
    counts[name] = count
    print(name, count, 'passed')
report.write_text(json.dumps({'status':'PASS','node_tests':counts},indent=2)+'\n')
