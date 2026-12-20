"""Cross-check local and downloaded CI manifests. Never publish or tag."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def require(ok, label):
    if not ok:
        raise ValueError(label)


def identity():
    def git(*args):
        return subprocess.check_output(['git', *args], text=True).strip()
    require(not git('status', '--porcelain'), 'Dirty checkout')
    return {'commit':git('rev-parse','HEAD'), 'tree':git('rev-parse','HEAD^{tree}'),
            'lockfile_sha256':hashlib.sha256(Path('package-lock.json').read_bytes()).hexdigest()}


def counts(row, expected):
    require(expected>0 and row == dict(passed=expected,total=expected,failed=0,skipped=0), 'Test count mismatch')


def gate(row, names, expected):
    require(row['status']=='PASS' and row['problems']==[], 'Failed manifest')
    env=row['environment']
    require(env['dirty'] is False and all(env[k]==expected[k] for k in ('commit','lockfile_sha256')), 'Identity mismatch')
    require([g['name'] for g in row['gates']]==names and
            all(g['exit_code']==0 and g.get('error') is None for g in row['gates']), 'Missing or failed gate')


def coverage(quality):
    for name in ('branches','statements','lines','functions'):
        for data in [quality['coverage'],quality['applications']['backend'],quality['applications']['frontend']]:
            metric=data[name]
            require(0<metric['total'] and 95*metric['total']<=100*metric['covered']<=100*metric['total'], 'Coverage below floor')
    for module in ('decision','readiness','defects','access'):
        b=quality['coverage_files'][f'apps/backend/src/release/{module}.ts']['branches']
        require(b['total']>0 and b['total']==b['covered'], 'Policy branch gap')


def verify(directory, expected, hosted=False):
    def read(name):
        return json.loads((directory/(name+'.json')).read_text())
    quality=read('quality')
    gate(quality, 'docs policy-mutations typecheck lint format build vitest api browser advanced audit'.split(), expected)
    coverage(quality)
    for suite,n in dict(vitest=378,api=27,browser=18,advanced=15).items():
        counts(quality['tests'][suite],n)
    for engine in ['firefox','webkit']:
        row=read(engine)
        require(row.get('status')=='PASS',engine+' compatibility manifest failed')
        gate(row,['build','browser'],expected)
        require(row['browser']==engine, 'Engine mismatch')
        counts(row['tests'],18)
    if hosted:
        return
    row=read('reliability')
    plans={'api-repeat':81,'browser-repeat':54,'advanced-repeat':45,'reverse-tasks':9,'reverse-states':8,'reverse-smoke':1}
    gate(row,['build',*plans],expected)
    require(set(row['checks'])==set(plans),'Reliability inventory')
    for key,n in plans.items():
        check=row['checks'][key]
        require(check['status']=='PASS' and check['retries']==0,'Reliability failure')
        counts(check['counts'],n)
    systems=set()
    inventory=json.loads(Path(__file__).with_name('inventory.json').read_text())
    for name in ['live1','live2']:
        record=read(name)
        before=record['before']
        require(before['clean'] is True and before['head']==expected['commit'] and before['tree']==expected['tree']
                and before['inputs']['package-lock.json']==expected['lockfile_sha256'], 'Live identity mismatch')
        require(record['status']=='REHEARSAL_PASSED' and record['cleanup']=='REMOVED' and
                record['unchanged'] is True and record['workspace_removed'] is True and
                record['replay_passed'] is True and len(record['source_sha256'])==64 and
                record['source_sha256']==record['restored_sha256'],'Live recovery')
        for role in ('source','target'):
            entry=record['clusters'][role]
            require(entry['checks']==inventory[role] and entry['cleanup']=='REMOVED' and entry['clean_stop'] is True,'Cluster failure')
            systems.add(entry['system'])
        for key in ('adapter','journey'):
            require(record[key]['checks']==inventory[key] and record[key]['node_warning_count']==0,'Live inventory')
        for width in (360,1280):
            scan=read(name+'-axe-'+str(width))
            require(scan['passes']>0 and scan['violations']==scan['incomplete']==[],'Board accessibility')
        operations(read(name+'-ops'))
    require(len(systems)==4,'Cluster reuse')
    a,b=read('live1'),read('live2')
    for key in ('image_id','installed','before','adapter','journey'):
        require(a[key]==b[key],'Rehearsal drift '+key)


def operations(data):
    import math
    failed=[]
    for key in ('android','iphone','postman','k6'):
        result=data.get(key,{})
        if not result or 'failure' in result:
            failed.append(f"{key} at {result.get('stage','unknown')} ({result.get('failure','missing')})")
    require(not failed,', '.join(failed))
    for key,device,scheme in [('android','Pixel 5','dark'),('iphone','iPhone 13','light')]:
        mobile=data[key]
        require(mobile.get('device')==device and mobile['scheme']==scheme and mobile['passes']>0
                and mobile['violations']==mobile['incomplete']==[],key+' emulation or accessibility')
    post=data['postman']
    require(post.get('requests')==post.get('assertions')==31 and post['failures']==0 and post['version'],'Postman inventory')
    k=data['k6']
    require(k.get('requests')==60 and k['failed']==0 and k['correct']==1 and k['vus']==2 and k['created']==12 and k['rate']>0,'Load inventory')
    for key in ('read','write'):
        times=[k[key][stat] for stat in ('med','p(95)','p(99)','max')]
        require(all(math.isfinite(n) and n>=0 for n in times) and times==sorted(times) and times[-1]>0,'Invalid latency')


def release(directory, hosted):
    expected=identity()
    verify(directory,expected)
    verify(hosted,expected,hosted=True)
    summary=json.loads((directory/'summary.json').read_text())
    require(all(summary[k]==v for k,v in expected.items()) and summary['status']=='LOCAL_CANDIDATE_PASSED'
            and summary['failures']==[],'Local qualification missing')
    g=summary['grafana']
    require(g['matched']==2 and g['anonymous']=='denied' and g['cleanup']=='REMOVED','Dashboard evidence')
    for path in ('package.json','apps/backend/package.json','apps/frontend/package.json'):
        require(json.loads(Path(path).read_text())['version']=='2.0.0','Version review required in '+path)
    lock=json.loads(Path('package-lock.json').read_text())
    require(lock['version']=='2.0.0' and all(lock['packages'][key]['version']=='2.0.0' for key in ('','apps/frontend','apps/backend')),'Version lock mismatch')
    require(identity()==expected,'Checkout drift')
    print('MANIFEST_PARITY_ONLY',expected['commit'],'Manual approval and provenance review required.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('local',type=Path)
    parser.add_argument('hosted',type=Path)
    args=parser.parse_args()
    release(args.local,args.hosted)
