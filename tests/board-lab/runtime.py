"""One disposable rootless Podman trial. Temporary Node workspace and private Unix socket."""
import recovery
import shutil
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import signal
import subprocess
import sys
import tempfile
import time

KIT = Path(__file__).resolve().parent
ROOT = Path.cwd().resolve()
OUT = ROOT/'test-results'/'board-lab'/secrets.token_hex(8)/'live.json'
PINS = json.loads((KIT/'pins.json').read_text())
DIGEST = PINS['digest']
REF = 'docker.io/library/postgres@' + DIGEST
LABEL = 'io.sparkcubelabs.playwright-lab.405c3'
SOCKET = '/var/run/postgresql'
DB = 'lab_smoke'
from prepare import ADAPTER, Failure, require, prepare, validate, command, verify
# A fresh random bootstrap password exists only inside this container.
BOOT = """set -o pipefail
POSTGRES_PASSWORD="$(od -An -N32 -tx1 /dev/urandom | tr -d '[:space:]')"
test "${#POSTGRES_PASSWORD}" -eq 64
export POSTGRES_PASSWORD
exec /usr/local/bin/docker-entrypoint.sh postgres -c listen_addresses= -c unix_socket_directories=/var/run/postgresql,/lab
"""
READY = """test "$(cat /proc/1/comm)" = postgres || exit 2
exec pg_isready -q -h /var/run/postgresql -U postgres -d lab_smoke -t 2
"""
def snapshot():
    def git(*args):
        return subprocess.run(['git','--no-optional-locks',*args],cwd=ROOT,text=True,
                              capture_output=True,check=True,timeout=20).stdout.strip()
    require(git('rev-parse','--show-toplevel') == str(ROOT), 'Expected repository root')
    formatted={f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in PINS['formatted']}
    return dict(formatted=formatted,head=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}'),
                clean=not git('status','--porcelain'),branch=git('branch','--show-current'),
                inputs={f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest()
                        for f in PINS['inputs']})


def pod(*args, allowed=(0,), timeout=35, stdin=None):
    p = subprocess.run(['podman','--remote=false',*args],cwd=KIT,input=stdin,
                       capture_output=True,text=True,timeout=timeout)
    if p.returncode not in allowed:
        hint = 'command failed'
        for keyword in ('permission denied','no space left','rate limit','unauthorized',
                        'invalid option','unknown option','timeout','not found','no such image','connection refused','denied'):
            if keyword in p.stderr.lower():
                hint = keyword
                break
        raise Failure(f'podman {args[0]} exit {p.returncode} ({hint})')
    return p


def check_host(raw):
    host = raw['host']
    require(host['security']['rootless'] is True, 'Rootless Podman required')
    require((host['os'],host['arch']) == ('linux','amd64'), 'Linux amd64 required')
    return dict(rootless=True, os=host['os'], arch=host['arch'],
                selinux=host['security'].get('selinuxEnabled'),cgroups=host.get('cgroupVersion'),
                version=raw['version'].get('Version',raw['version'].get('version')))


def image_id(meta):
    require(meta['Os']=='linux' and meta['Architecture']=='amd64', 'Image platform mismatch')
    require(meta.get('Digest')==DIGEST or REF in (meta.get('RepoDigests') or []),
            'Pinned registry digest absent from local image')
    ident = meta['Id'].removeprefix('sha256:')
    require(re.fullmatch('[a-f0-9]{64}',ident), 'Invalid local image ID')
    return ident


def owned(key, name, token):
    row = json.loads(pod('container','inspect',key).stdout)[0]
    cid = row['Id']
    require(re.fullmatch('[a-f0-9]{64}',cid) and key in (name,cid) and
            row['Name'].lstrip('/')==name and
            (row['Config'].get('Labels') or {}).get(LABEL)==token, 'Container ownership mismatch')
    return row


def readiness(cid, limit=90):
    end = time.monotonic()+limit
    attempts = 0
    while time.monotonic()<end:
        attempts += 1
        p = pod('exec','--user','postgres',cid,'/bin/sh','-c',READY,
                timeout=10,allowed=(0,1,2))
        if p.returncode==0:
            return attempts
        time.sleep(0.5)
    raise Failure('Final server readiness deadline exceeded')


def cleanup(key,name,token):
    if pod('container','exists',key,allowed=(0,1)).returncode==1:
        return 'ABSENT'
    cid = owned(key,name,token)['Id']
    pod('rm','--force',cid,timeout=60)
    require(pod('container','exists',cid,allowed=(0,1)).returncode==1,'Removal unverified')
    return 'REMOVED'


def isolated(row, image, sock):
    h = row['HostConfig']
    require(row['Image'].removeprefix('sha256:')==image, 'Unexpected container image')
    require(h['NetworkMode']=='none' and not h.get('PortBindings') and
            not h.get('PublishAllPorts') and h['Privileged'] is False, 'Isolation mismatch')
    mounts=[m for m in row.get('Mounts') or [] if m['Type']!='tmpfs']
    require(len(mounts)==1 and mounts[0]['Type']=='bind' and
            mounts[0]['Source']==str(sock) and mounts[0]['Destination']=='/lab'
            and mounts[0]['RW'] is True, 'Unexpected socket mount')


def create_args(name, token, image, sock):
    return ['create','--name',name,'--label',LABEL+'='+token,'--pull=never',
            '--network=none','--http-proxy=false','--image-volume=ignore',
            '--volume',str(sock)+':/lab:Z','--tmpfs','/var/lib/postgresql:rw,size=512m,mode=0755','--timeout=300',
            '--env','POSTGRES_DB='+DB,'--entrypoint=/bin/bash',image,'-ec',BOOT]


APPLICATION = sys.argv[1:] == ['--application']


def trial(report, folder):
    report['stage']='podman'
    report['host']=check_host(json.loads(pod('info','--format','json').stdout))
    report['stage']='cached image'
    image=report['image_id']=image_id(json.loads(pod('image','inspect',REF).stdout)[0])
    require(image==PINS['image_id'],'Image changed since B2')
    report['stage']='candidate preparation'
    target,env=prepare(ROOT,folder,report)
    if APPLICATION:
        report['phase']='Board application'
        backend=target/'apps/backend'
        shutil.copyfile(KIT/'application.mjs',backend/'exercise.mjs')
        shutil.copyfile(ROOT/'apps/backend/1797760002000-sessions.js',backend/'1797760002000-sessions.js')
        shutil.copytree(ROOT/'apps/frontend/dist/board',backend/'web')
        shutil.copytree(ROOT/'apps/backend/dist/board',backend/'dist/board')
    report['clusters']={}
    data=None
    for role in ('source','target'):
        entry=report['clusters'][role]={}
        report['cleanup']='UNVERIFIED'
        report['stage']=role
        try:
            data=cluster(entry,folder,image,target,env,role,data,report)
        finally:
            if all(item.get('cleanup')=='REMOVED' for item in report['clusters'].values()):
                report['cleanup']='REMOVED'
        require(entry['cleanup']=='REMOVED','Cluster cleanup incomplete')
        verify(target)
    report.update(stage='complete',cleanup='REMOVED')


def cluster(report,folder,image,target,env,role,data,summary):
    print('Starting',role,'cluster',flush=True)
    sock=folder/'socket'
    require(folder.stat().st_mode & 0o077 == 0,'Private temporary directory required')
    sock.mkdir()
    # Only the mapped postgres user and caller need access inside the private parent.
    sock.chmod(0o777)
    token=secrets.token_hex(16)
    name=report['container']='sparkcube-405c3-'+token
    key=name
    report['stage']='create'
    print('Creating isolated container',name,flush=True)
    try:
        p=pod(*create_args(name,token,image,sock))
        cid=p.stdout.strip()
        require(re.fullmatch('[0-9a-f]{64}',cid),'Unexpected create output')
        key=cid
        report['stage']='inspect'
        isolated(owned(cid,name,token),image,sock)
        report['stage']='start'
        pod('start',cid)
        report['stage']='readiness'
        report['attempts']=readiness(cid)
        report['stage']='isolation'
        isolated(owned(cid,name,token),image,sock)
        fs=pod('exec','--user','postgres',cid,'stat','-f','-c','%T',
               '/var/lib/postgresql/18/docker').stdout.strip()
        require(fs=='tmpfs', 'PGDATA must be on tmpfs')
        report['isolation']=dict(network='none',privileged=False,published_ports=0,storage=fs)
        report['stage']='database setup'
        setup="""CREATE ROLE lab_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE ROLE lab_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT USAGE, CREATE ON SCHEMA public TO lab_owner;
SELECT extract(epoch from pg_postmaster_start_time())::text
WHERE current_setting('listen_addresses')='' AND current_setting('server_version_num')='180007';
"""
        started=pod('exec','-i','--user','postgres',cid,'psql','-X','-qAt','-w',
                   '-v','ON_ERROR_STOP=1','-h',SOCKET,'-U','postgres','-d',DB,stdin=setup).stdout.strip()
        require(re.fullmatch('[0-9]+[.][0-9]+',started),'Unexpected server identity')
        require((sock/'.s.PGSQL.5432').is_socket(),'Missing private socket')
        system=pod('exec','--user','postgres',cid,'psql','-X','-qAt','-w',
                   '-h',SOCKET,'-U','postgres','-d',DB,'-c',
                   'SELECT system_identifier FROM pg_control_system()').stdout.strip()
        require(system.isdigit(),'Invalid cluster identity')
        report.update(system=system,container_id=cid)
        report['stage']='Node probe'
        if role=='source':
            validate(command(target/'apps/backend',env,'node','probe.mjs',str(sock),started),report)
            report['stage']='pg_dump'
            print('Backing up migrated source and checking its fingerprint...',flush=True)
            data=recovery.backup(cid,summary)
        else:
            source=summary['clusters']['source']
            require(source['system']!=system and source['container_id']!=cid,'Expected a new cluster')
            report['stage']='pg_restore'
            print('Restoring into an empty cluster and comparing schema, data and history...',flush=True)
            recovery.restore(cid,data,summary)
            report['stage']='replay'
            recovery.replay(cid,target,env,sock,started,summary)
            report['stage']='adapter'
            print('Checking application transactions, rollback and both lock orders...',flush=True)
            result=command(target/'apps/backend',env,'node','adapter.mjs',str(sock),started)
            summary['adapter']={}
            validate(result,summary['adapter'],ADAPTER)
            report['stage']='live HTTP and browser'
            print('Checking isolated sessions, HTTP, dashboard, accessibility and counters...',flush=True)
            expected = ['anonymous','bad-login','expiry','rotation','roles','csrf','hidden','viewer',
                        'invalid-body','create','duplicate','search','precondition','blocked','passed',
                        'stale','approve','revoke','report','claim','submit','verify','reopen','audit',
                        'logout','inventory','dashboard-1280','dashboard-360']
            extra = dict(env)
            extra['PLAYWRIGHT_BROWSERS_PATH']=os.environ.get('PLAYWRIGHT_BROWSERS_PATH',
                str(Path(os.environ.get('XDG_CACHE_HOME',Path.home()/'.cache'))/'ms-playwright'))
            if shutil.which('k6'):
                extra['LAB_K6']=shutil.which('k6')
                expected.append('k6')
            expected.append('metrics')
            if APPLICATION:
                extra.pop('LAB_K6',None)
                expected = ['upgrade', 'rollback', 'reapply', 'seed', 'guard', 'anonymous', 'bad-login', 'expiry', 'rotation', 'restart', 'roles', 'csrf', 'hidden', 'viewer', 'invalid-body', 'create', 'duplicate', 'search', 'precondition', 'blocked', 'passed', 'stale', 'approve', 'revoke', 'report', 'claim', 'submit', 'verify', 'reopen', 'audit', 'logout', 'inventory', 'react-create', 'react-report', 'react-developer', 'react-verify', 'react-stale', 'react-recover', 'react-360', 'react-1280', 'react-revoke', 'react-filter', 'react-reload', 'react-status', 'react-project-control', 'react-switch', 'react-viewer', 'react-viewer-reload', 'react-logout']
            summary['journey']={}
            result=command(target/'apps/backend',extra,'node','exercise.mjs',str(sock),started,str(OUT.parent),timeout=190)
            validate(result,summary['journey'],expected)
        verify(target)
        report['stage']='stop'
        pod('stop','--time','15',cid)
        state=owned(cid,name,token)['State']
        require(state['Running'] is False and state['ExitCode']==0,'Unclean server shutdown')
        report['clean_stop']=True
    finally:
        report['cleanup']='UNVERIFIED'
        try:
            report['cleanup']=cleanup(key,name,token)
        except Exception as exc:
            report['cleanup_error']=describe(exc)
            raise
        print('Cleanup:',report['cleanup'],flush=True)
    sock.rmdir()
    report['stage']='complete'
    return data


def describe(exc):
    return str(exc) if isinstance(exc,Failure) else type(exc).__name__


def interrupt(*_):
    raise KeyboardInterrupt


def main():
    require(KIT == ROOT/'tests/board-lab','Run from the repository root')
    OUT.parent.mkdir(parents=True,exist_ok=False)
    report=dict(phase='4.07-4.17 rehearsal',utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                image=REF,stage='baseline',status='INCOMPLETE',cleanup='NOT_STARTED')
    tmp=None
    signal.signal(signal.SIGTERM,interrupt)
    try:
        require(os.geteuid()!=0,'Run without sudo')
        require(not any(os.environ.get(k) for k in ('GIT_DIR','GIT_INDEX_FILE','GIT_WORK_TREE')),
                'Expected standard Git paths')
        report['before']=snapshot()
        require(report['before']['inputs']==PINS['inputs'],'Contract or migration input changed')
        with tempfile.TemporaryDirectory(prefix='lab405c3-',dir='/tmp') as tmp:
            trial(report,Path(tmp))
        report['workspace_removed']=not Path(tmp).exists()
        require(report['workspace_removed'],'Temporary directory remains')
        require(report['cleanup']=='REMOVED','Container removal not confirmed')
        report['status']='REHEARSAL_PASSED'
    except (Exception, KeyboardInterrupt) as exc:
        report['error']=describe(exc)
        print('Stopped at',report['stage'],report['error'])
    finally:
        if tmp is not None:
            report['workspace_removed']=not Path(tmp).exists()
        try:
            report['unchanged']='before' in report and snapshot()==report['before']
        except Exception:
            report['unchanged']=False
        if not report['unchanged']:
            report['status']='CHECKOUT_UNVERIFIED'
        with OUT.open('x') as out:
            json.dump(report,out,indent=2,sort_keys=True)
            out.write('\n')
        print(report['status'],OUT)
    return 0 if report['status']=='REHEARSAL_PASSED' else 1


if __name__=='__main__':
    sys.exit(main())
