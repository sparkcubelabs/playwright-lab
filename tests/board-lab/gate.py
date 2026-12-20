"""Independently require two fresh, identical live test inventories."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

BASE = Path('test-results/board-lab')


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def compare(records):
    require(len(records)==2, 'Expected exactly two runs')
    for item in records:
        require(item['status']=='REHEARSAL_PASSED' and item['unchanged'] and
                item['workspace_removed'] and item['cleanup']=='REMOVED', 'Incomplete execution')
        require(item['source_sha256']==item['restored_sha256'] and item['replay_passed'], 'Recovery mismatch')
        require(len(item['journey']['checks']) in (29,30), 'Unexpected HTTP inventory')
    a,b=records
    for field in ('before','image_id','installed','journey','adapter'):
        require(a[field]==b[field], 'Mismatch '+field)
    systems=[entry['system'] for item in records for entry in item['clusters'].values()]
    require(len(set(systems))==4,'Reused cluster')
    return {'status':'REHEARSAL_PASSED','runs':2,'head':a['before']['head'],
            'tree':a['before']['tree'],'clean':a['before']['clean'],
            'lock':a['before']['inputs']['package-lock.json'],
            'k6':'PASS' if 'k6' in a['journey']['checks'] else 'NOT RUN',
            'unverified':['Postman CLI','Grafana','production sessions','iPhone WebKit','hosted parity']}


def main():
    records=[]
    BASE.mkdir(parents=True,exist_ok=True)
    for n in (1,2):
        print('Independent run',n,flush=True)
        old=set(BASE.glob('*/live.json'))
        subprocess.run([sys.executable,'-B','tests/board-lab/runtime.py'],check=True)
        new=set(BASE.glob('*/live.json'))-old
        require(len(new)==1,'Expected a fresh manifest')
        records.append(json.loads(new.pop().read_text()))
    summary=compare(records)
    require(hashlib.sha256(Path('package-lock.json').read_bytes()).hexdigest()==summary['lock'],'Lock drift')
    require(subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==summary['head'],'Commit drift')
    print(json.dumps(summary,indent=2))


if __name__=='__main__':
    main()
