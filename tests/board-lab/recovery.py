"""Logical recovery of a synthetic fixture. Only the current run's bytes are accepted."""
import hashlib
import json
from pathlib import Path
import subprocess
from prepare import require, command, validate, RESTORED

SQL = Path(__file__).with_name('snapshot.sql').read_text()
CONNECTION = ['-h','/var/run/postgresql','-U','lab_owner','-w','-d','lab_smoke']
DUMP = ['pg_dump', *CONNECTION, '--format=custom','--no-acl','--no-owner']
RESTORE = ['pg_restore', *CONNECTION, '--single-transaction','--exit-on-error','--no-owner','--no-acl']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def binary(cid, args, data=None):
    cmd=['podman','--remote=false','exec','-i','--user','postgres',cid,*args]
    p=subprocess.run(cmd,input=data or b'',capture_output=True,timeout=60)
    require(p.returncode==0 and not p.stderr.strip(),args[0]+' failed or produced diagnostics')
    return p.stdout


def sql(cid, statement):
    raw=binary(cid,['psql','-X','-qAt','-v','ON_ERROR_STOP=1',*CONNECTION],statement.encode())
    return json.loads(raw)


def fingerprint(row):
    require([len(rows) for rows in row['rows']]==[5,2,6,0,3,2,1,3,2], 'Unexpected table sizes')
    require([x['name'] for x in row['history']]==['1797760000000-projects','1797760001000-evidence'],
            'Unexpected ledger')
    require(row['triggers'] and row['indexes'],'Missing schema evidence')
    require(row['columns'] and row['constraints'] and row['sequences'] and row['relations']
            and all(item[2]=='lab_owner' for item in row['relations']), 'Incomplete schema or wrong owner')
    return digest(json.dumps(row,sort_keys=True).encode())


def check_archive(data, expected):
    require(data.startswith(b'PGDMP') and digest(data)==expected,'Invalid or altered archive')


def backup(cid, report):
    before=fingerprint(sql(cid,SQL))
    data=binary(cid,DUMP)
    checksum=digest(data)
    check_archive(data,checksum)
    require(before==fingerprint(sql(cid,SQL)), 'Source changed during backup')
    report.update(source_sha256=before,archive_sha256=checksum,archive_bytes=len(data))
    return data


def restore(cid, data, report):
    check_archive(data,report['archive_sha256'])
    require(sql(cid,"SELECT to_json(count(*)) FROM pg_class WHERE relnamespace='public'::regnamespace;")==0,
            'Target contains relations')
    binary(cid,RESTORE,data)
    result=fingerprint(sql(cid,SQL))
    require(result==report['source_sha256'],'Restore differs from source')
    report['restored_sha256']=result


def replay(cid, target, env, sock, started, report):
    backend=target/'apps/backend'
    proc=command(backend,env,'node','probe.mjs',str(sock),started,'restored')
    validate(proc,report['clusters']['target'],RESTORED)
    require(fingerprint(sql(cid,SQL))==report['source_sha256'],'Replay changed restored state')
    report['replay_passed']=True
