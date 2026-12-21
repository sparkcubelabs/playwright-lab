"""Local B and C evidence for a clean candidate. No release or remote write."""
import argparse, json, os, platform, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from verify import identity, verify, require, operations
from candidate import complete, metadata, fingerprints, IMAGES
from dashboard import grafana, pod
from contextlib import nullcontext
from webkit_host import webkit, ENDPOINT
HERE=Path(__file__).resolve().parent
root=Path('test-results')
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--pull',action='store_true',help='Pull both approved linux/amd64 images by digest')
    parser.add_argument('--container-webkit',action='store_true')
    parser.add_argument('--pull-webkit',action='store_true')
    parser.add_argument('--preflight-only',action='store_true')
    parser.add_argument('--copy-to',type=Path,help='Existing directory for a unique evidence copy')
    args=parser.parse_args()
    require(not args.pull_webkit or args.container_webkit,'Specify --container-webkit')
    require(ENDPOINT not in os.environ,'Refusing inherited WebKit endpoint')
    require(os.geteuid()!=0 and Path.cwd()==HERE.parents[1],'Run as a regular user at repository root')
    if args.preflight_only:
        with webkit({'images':{}},args.pull_webkit) if args.container_webkit else nullcontext() as endpoint:
            env=dict(os.environ)
            if endpoint:env[ENDPOINT]=endpoint
            return subprocess.run(['node',HERE/'preflight.mjs'],env=env).returncode
    start=identity()
    metadata()
    root.mkdir(exist_ok=True)
    out=Path(tempfile.mkdtemp(prefix='release-local-',dir=root))
    report=dict(**start,host=[platform.system(),platform.machine(),platform.release(),os.cpu_count()],passed=[],failures=[],images={},status='REVIEW')
    def guarded(label,fn):
        print('==',label,flush=True)
        require(identity()==start,'Checkout drift')
        try:
            fn()
            report['passed'].append(label)
        except Exception as exc:
            print('REVIEW',label,type(exc).__name__,str(exc)[:180],flush=True)
            report['failures'].append(label)
        require(identity()==start,'Checkout drift')
    def run(*cmd):
        env=dict(os.environ)
        if endpoint and (cmd[-1]=='webkit' or cmd[-1] in (HERE/'live.py',HERE/'preflight.mjs')):
            env[ENDPOINT]=endpoint
        subprocess.run(cmd,check=True,timeout=1200,env=env)
    def collect(pattern,name,*cmd):
        old=set(root.glob(pattern))
        try:run(*cmd)
        finally:
            fresh=set(root.glob(pattern))-old
            if len(fresh)==1:
                source=fresh.pop()
                shutil.copyfile(source,out/(name+'.json'))
                if name.startswith('live'):
                    for file in ['ops.json','axe-360.json','axe-1280.json','iphone.png','android.png','dashboard-1280.png','dashboard-360.png']:
                        path=source.parent/file
                        if path.is_file():shutil.copyfile(path,out/(name+'-'+file))
            else:raise ValueError('Expected one new report for '+name)
    def image(key):
        ref=IMAGES[key]
        require(os.environ.get('LAB_'+key.upper()+'_REF',ref)==ref,'Unexpected image override '+key)
        if args.pull:pod('pull',ref)
        info=json.loads(pod('image','inspect',ref))[0]
        require(info['Architecture']=='amd64' and info['Os']=='linux' and (ref in (info.get('RepoDigests') or []) or info.get('Digest')==ref.split('@')[1]),'Image mismatch')
        report['images'][key]=dict(ref=ref,id=info['Id'])
        if key=='k6':os.environ['BOARD_K6_IMAGE']=ref
    def qualify():
        os.environ.pop('BOARD_K6_IMAGE',None)
        for key in ('k6','grafana'):
            guarded('image '+key,lambda:image(key))
        if report['failures']:
            return
        guarded('mobile regression',lambda:run('node','--test',HERE/'mobile.test.mjs'))
        guarded('quality',lambda:collect('evidence/*/manifest.json','quality','npm','run','evidence'))
        for check in ('check_supply_chain','test_supply_chain','test_policy_coverage'):
            guarded(check,lambda:run(sys.executable,'-B','scripts/'+check+'.py'))
        for directory in ('tests/board-lab','tests/storybook','tests/release'):
            guarded(directory,lambda:run(sys.executable,'-B','-m','unittest','discover','-s',directory))
        guarded('contract',lambda:run(sys.executable,'-B','contracts/v2/check.py'))
        guarded('Postman reference', lambda: (out/'board.postman_collection.json').write_bytes(subprocess.check_output(['node',HERE/'reference.mjs'])))
        for script in ('test:migrations','test:storybook'):
            guarded(script,lambda:run('npm','run',script))
        for engine in ('firefox','webkit'):
            guarded(engine,lambda:collect('compatibility/'+engine+'/*/manifest.json',engine,'npm','run','test:compatibility','--',engine))
        guarded('reliability',lambda:collect('reliability/*/manifest.json','reliability','npm','run','test:reliability'))
        guarded('board build',lambda:run('npm','run','board:build'))
        if 'board build' in report['passed']:
            for n in ('live1','live2'):
                guarded(n,lambda:collect('board-lab/*/live.json',n,sys.executable,'-B',HERE/'live.py'))
                guarded(n+' operations',lambda:operations(json.loads((out/(n+'-ops.json')).read_text())))
        if 'grafana' in report['images']:
            guarded('grafana',lambda:report.update(grafana=grafana(report['images']['grafana']['ref'],out,json.loads((out/'live1-ops.json').read_text()))))
        if all((out/(key+'.json')).is_file() for key in ('quality','firefox','webkit','reliability','live1','live2','live1-ops','live2-ops')):
            guarded('local parity',lambda:verify(out,start))
        else:
            report['failures'].append('missing parity inputs')
    try:
        report['stage']='WebKit runtime'
        with webkit(report,args.pull_webkit) if args.container_webkit else nullcontext() as endpoint:
            report['stage']='browser preflight'
            guarded('browser preflight',lambda:run('node',HERE/'preflight.mjs'))
            if not report['failures']:
                report['stage']='qualification'
                qualify()
                report['stage']='WebKit cleanup'
        require(identity()==start,'Checkout drift')
        if not report['failures'] and 'grafana' in report and 'local parity' in report['passed']:
            report['status']='LOCAL_CANDIDATE_PASSED'
            report['stage']='evidence integrity'
            report['sha256']=fingerprints(out)
            complete(dict(report,stage='complete'),start)
            report['stage']='complete'
    except Exception as exc:
        report['status']='REVIEW'
        report['failures'].append(report['stage'])
        print('REVIEW',report['stage'],type(exc).__name__,str(exc)[:240],flush=True)
    finally:
        (out/'summary.json').write_text(json.dumps(report,indent=2))
        with zipfile.ZipFile(out.with_suffix('.zip'),'x',zipfile.ZIP_DEFLATED) as z:
            for file in sorted(out.iterdir()):
                if file.is_file():z.write(file,file.name)
        archive=out.with_suffix('.zip')
        print(report['status'],report['failures'],archive)
        if args.copy_to:
            target=args.copy_to/('playwright-lab-v2.0.0-'+start['commit'][:10]+'-'+archive.name)
            with zipfile.ZipFile(archive) as z:
                require(z.testzip() is None and json.loads(z.read('summary.json'))['commit']==start['commit'],'Archive identity mismatch')
            with target.open('xb') as f, archive.open('rb') as src:
                shutil.copyfileobj(src,f)
            print('New evidence:',target.absolute())
    return int(report['status']!='LOCAL_CANDIDATE_PASSED')
if __name__=='__main__':sys.exit(main())
