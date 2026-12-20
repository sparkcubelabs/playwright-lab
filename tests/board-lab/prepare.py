import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

KIT = Path(__file__).resolve().parent
PINS = json.loads((KIT/'pins.json').read_text())
CHECKS = ['identity', 'fresh', 'empty-down', 'first-step', 'seed', 'guard-projects', 'upgrade', 'snapshot', 'repeat', 'claim', 'submit-verify-reopen', 'approve', 'duplicate-login', 'blank-login', 'duplicate-role', 'unknown-role', 'duplicate-build', 'foreign-creator', 'non-qa', 'negative-revision', 'negative-version', 'foreign-check', 'duplicate-check', 'bad-result', 'foreign-defect', 'non-developer', 'claim-required', 'open-claim', 'invalid-state', 'missing-fix', 'blank-fix', 'blocking-required', 'duplicate-approval', 'wrong-revision', 'wrong-reviewer', 'foreign-approval', 'active-revision', 'blank-reason', 'missing-reason', 'wrong-revoker', 'revoke-other', 'invalidate', 'audit-order', 'foreign-actor', 'foreign-history', 'audit-update', 'audit-delete', 'audit-truncate', 'guard-evidence', 'history']
RESTORED = ['identity', 'restored-ledger', 'restored-repeat', 'restored-audit', 'restored-revision', 'restored-write']


ADAPTER = ['adapter-identity', 'create', 'copy', 'duplicate', 'foreign-member', 'foreign-parent', 'foreign-child', 'role', 'blocked', 'atomic', 'ready', 'missing', 'decision', 'no-op', 'other-reviewer', 'invalidate', 'resolve', 'approval-first', 'reopen-first', 'audit', 'idle-errors']

class Failure(Exception):
    pass


def require(ok, message):
    if not ok:
        raise Failure(message)


def verify(target):
    for name in ('apps/backend/scripts/migrate.mjs','apps/backend/package.json'):
        require(hashlib.sha256((target/name).read_bytes()).hexdigest()==PINS['inputs'][name],
                'Unexpected staged file '+name)


def prepare(root, folder, report):
    target=folder/'workspace'
    backend=target/'apps/backend'
    (backend/'scripts').mkdir(parents=True)
    for name in ('apps/backend/scripts/migrate.mjs','apps/backend/package.json'):
        shutil.copyfile(root/name,target/name)
    verify(target)
    shutil.copyfile(KIT/'probe.mjs',backend/'probe.mjs')
    shutil.copyfile(root/'tests/migrations/schema.mjs',backend/'schema.mjs')
    shutil.copytree(root/'apps/backend/migrations',backend/'migrations')
    shutil.copyfile(KIT/'adapter.mjs',backend/'adapter.mjs')
    shutil.copyfile(root/'tests/migrations/board.mjs',backend/'board.mjs')
    for file in ('service.mjs','exercise.mjs','load.js','dashboard.html'):
        shutil.copyfile(KIT/file,backend/file)
    for file in ('requests.mjs','reference.mjs','openapi.json','preview.mjs'):
        shutil.copyfile(root/'contracts/v2'/file,backend/file)
    for section in ('storage','release'):
        shutil.copytree(root/'apps/backend/dist'/section,backend/'dist'/section)
    modules=root/'node_modules'
    for name,version in PINS['versions'].items():
        meta=json.loads((modules/name/'package.json').read_text())
        require((meta['name'],meta['version'])==(name,version),'Wrong version '+name)
    (target/'node_modules').symlink_to(modules,target_is_directory=True)
    report['installed']=PINS['versions']
    return target,dict(PATH=os.environ['PATH'],HOME=str(folder),TMPDIR=str(folder),LANG='C.UTF-8')


def command(folder, env, *cmd, timeout=90):
    return subprocess.run(cmd, cwd=folder, env=env, text=True, capture_output=True,
                          timeout=timeout, stdin=subprocess.DEVNULL)


def validate(result,report,expected=CHECKS):
    lines=result.stdout.strip().splitlines()
    require(lines,'No Node evidence')
    row=json.loads(lines[-1])
    if result.returncode:
        if type(row.get('line')) is int:
            report['probe_line']=row['line']
        report['probe_frames']=[n for n in row.get('frames',[]) if type(n) is int][:8]
        completed=row.get('completed',[])
        if isinstance(completed,list) and completed==expected[:len(completed)]:
            report['completed']=completed
        stage=row.get('stage')
        code=str(row.get('code'))
        raise Failure('Probe failed at '+(stage if stage in expected else 'unknown')+
                      ' '+(code if re.fullmatch('[a-zA-Z0-9_]{1,36}',code) else 'unknown'))
    require(row=={'checks':expected},'Incomplete probe evidence')
    report['checks']=row['checks']
    report['node_warning_count']=len(re.findall(r'Warning:',result.stderr))
    require(not report['node_warning_count'],'Review Node warnings')
