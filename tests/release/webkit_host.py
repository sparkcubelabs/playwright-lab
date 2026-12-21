"""Opt-in rootless WebKit server for hosts without the browser's Linux libraries."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
from contextlib import contextmanager

from verify import require
from candidate import WEBKIT

REPO = 'mcr.microsoft.com/playwright'
ENDPOINT = 'LAB_WEBKIT_WS'
SERVER = r"""
const fs = require('node:fs');
const {webkit} = require('/opt/lab-core');
(async () => {
  const server = await webkit.launchServer({host:'127.0.0.1', port:0, headless:true, timeout:60000});
  const endpoint = new URL(server.wsEndpoint());
  endpoint.hostname = '127.0.0.1';
  fs.writeFileSync('/tmp/lab-endpoint', endpoint.href, {mode:0o600, flag:'wx'});
  process.once('SIGTERM', () => server.close().then(() => process.exit(0)));
  server.on('close', () => process.exit(0));
})().catch(error => { console.error(error.message); process.exit(1); });
"""

def pod(*args,timeout=60):
    return subprocess.check_output(['podman','--remote=false',*args],text=True,timeout=timeout).strip()

def version(root):
    lock=json.loads((root/'package-lock.json').read_text())['packages']
    versions=set()
    for package in ('playwright-core','playwright','@playwright/test'):
        key='node_modules/'+package
        value=json.loads((root/key/'package.json').read_text())['version']
        require(value==lock[key]['version'],'Playwright lock mismatch: '+key)
        versions.add(value)
    require(versions=={'1.66.0'},'Requalify the browser image for this Playwright version')
    return versions.pop()

def valid_endpoint(value):
    match=re.fullmatch(r'ws://127\.0\.0\.1:([1-9][0-9]{0,4})/[A-Za-z0-9_-]{16,128}',value)
    require(match and int(match[1])<=65535,'Invalid local browser endpoint')
    return value

def select_image(ver,pull):
    host=json.loads(pod('info','--format','json'))['host']
    require(host['security']['rootless'] is True and host['arch']=='amd64' and host['os']=='linux','Expected rootless Linux amd64 Podman')
    tag=f'{REPO}:v{ver}-noble'
    if pull:
        print('Pulling',tag,flush=True)
        pod('pull',REPO+'@'+WEBKIT,timeout=1200)
    try:
        raw=pod('image','inspect',REPO+'@'+WEBKIT)
    except subprocess.CalledProcessError:
        raw=pod('image','inspect',tag)
    image=json.loads(raw)[0]
    digest=image.get('Digest','')
    ident=image['Id'].removeprefix('sha256:')
    require(image['Os']=='linux' and image['Architecture']=='amd64' and
            re.fullmatch('sha256:[a-f0-9]{64}',digest) and re.fullmatch('[a-f0-9]{64}',ident),
            'Invalid WebKit image metadata')
    require(digest == WEBKIT, 'Unexpected WebKit image digest')
    return dict(tag=tag,digest=digest,id=ident)

def ready(cid):
    for _ in range(90):
        result=subprocess.run(['podman','--remote=false','exec',cid,'cat','/tmp/lab-endpoint'],
                              text=True,capture_output=True,timeout=10)
        if result.returncode==0 and result.stdout:
            return valid_endpoint(result.stdout.strip())
        if pod('inspect','--format','{{.State.Running}}',cid)!='true':
            raise RuntimeError('WebKit exited: '+pod('logs','--tail','10',cid)[:500])
        time.sleep(1)
    raise RuntimeError('Timed out waiting for WebKit')

@contextmanager
def webkit(report,pull=False):
    require(ENDPOINT not in os.environ,'Refusing inherited WebKit endpoint')
    root=Path.cwd()
    image=select_image(version(root),pull)
    report['images']['webkit']=image
    print('WebKit runtime',image['tag'],image['digest'],flush=True)
    with tempfile.TemporaryDirectory(prefix='pw-core-') as name:
        core=Path(name)/'core'
        source=root/'node_modules/playwright-core'
        require(not source.is_symlink() and not any(p.is_symlink() for p in source.rglob('*')),'Unexpected symlink in Playwright core')
        shutil.copytree(source,core)
        cid=pod('create','--pull=never','--network=host','--http-proxy=false','--user=0:0',
                '--cap-drop=ALL','--security-opt=no-new-privileges','--shm-size=512m','--init',
                '--volume',str(core)+':/opt/lab-core:ro,Z','--env','PLAYWRIGHT_BROWSERS_PATH=/ms-playwright',
                '--entrypoint=node',image['id'],'-e',SERVER)
        require(re.fullmatch('[0-9a-f]{64}',cid),'Invalid WebKit container ID')
        image['cleanup']='UNVERIFIED'
        try:
            pod('start',cid)
            yield ready(cid)
        finally:
            pod('rm','--force','--volumes',cid)
            require(subprocess.run(['podman','--remote=false','container','exists',cid]).returncode==1,
                    'WebKit cleanup unconfirmed')
            image['cleanup']='REMOVED'
            print('WebKit cleanup: REMOVED',flush=True)
