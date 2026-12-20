"""Generate a reviewable release metadata diff without editing tracked files."""
from pathlib import Path
import difflib,hashlib,json,subprocess
from verify import identity,require

def upgrade():
    identity()
    paths=['package.json','apps/backend/package.json','apps/frontend/package.json','package-lock.json','tests/board-lab/pins.json']
    original={p:Path(p).read_text() for p in paths}
    meta={k:json.loads(v) for k,v in original.items()}
    lock=meta['package-lock.json']
    pins=meta['tests/board-lab/pins.json']['inputs']
    updated={}
    for path in paths[:3]:
        key='' if path=='package.json' else str(Path(path).parent)
        require(meta[path]['private'] is True and meta[path]['version']==lock['packages'][key]['version']=='1.0.1','Unexpected manifest')
        meta[path]['version']=lock['packages'][key]['version']='2.0.0'
        updated[path]=original[path].replace('"version": "1.0.1"','"version": "2.0.0"',1)
    require(lock['version']=='1.0.1','Unexpected lock')
    lock['version']='2.0.0'
    updated['package-lock.json']=original['package-lock.json'].replace('"version": "1.0.1"','"version": "2.0.0"',4)
    pinfile=paths[-1]
    updated[pinfile]=original[pinfile]
    for key in ('package-lock.json','apps/backend/package.json'):
        old=hashlib.sha256(original[key].encode()).hexdigest()
        require(old==pins[key],'Unreviewed pin drift '+key)
        pins[key]=hashlib.sha256(updated[key].encode()).hexdigest()
        updated[pinfile]=updated[pinfile].replace(old,pins[key])
    patch=[]
    for path in paths:
        require(json.loads(updated[path])==meta[path],'Non-version drift '+path)
        patch.extend(difflib.unified_diff(original[path].splitlines(True),updated[path].splitlines(True),'a/'+path,'b/'+path))
    return ''.join(patch)
if __name__=='__main__':
    content=upgrade()
    target=Path('test-results/v2-version.patch')
    target.parent.mkdir(exist_ok=True)
    target.write_text(content)
    subprocess.run(['git','apply','--check',target],check=True)
    print(content)
    print('Version patch for review:',target)
