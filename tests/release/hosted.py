"""Read-only retrieval of the quality and compatibility manifests for current main."""
import json, subprocess, sys, tempfile, shutil
from pathlib import Path
from verify import identity, release, require
repo='sparkcubelabs/playwright-lab'
def gh(*args):
    return subprocess.check_output(['gh',*args,'--repo',repo],text=True)
if __name__=='__main__':
    local=Path(sys.argv[1])
    expected=identity()
    rows=json.loads(gh('run','list','--workflow','quality.yml','--branch','main','--event','push','--commit',expected['commit'],
        '--limit','1','--json','databaseId,attempt,headSha,headBranch,conclusion,event,url'))
    require(len(rows)==1,'Expected a main push run for current HEAD')
    run=rows[0]
    require(run['headSha']==expected['commit'] and run['headBranch']=='main' and run['event']=='push' and run['conclusion']=='success','Hosted check incomplete')
    out=Path(tempfile.mkdtemp(prefix='hosted-',dir='test-results'))
    (out/'run.json').write_text(json.dumps(run,indent=2))
    print(run['url'],out,flush=True)
    for suite,kind in [('quality','quality-evidence'),('firefox','compatibility-firefox'),('webkit','compatibility-webkit')]:
        dest=out/suite
        gh('run','download',str(run['databaseId']),'--name',f"{kind}-{run['databaseId']}-{run['attempt']}",'--dir',str(dest))
        sources=list(dest.rglob('manifest.json'))
        require(len(sources)==1,'Expected one manifest for '+suite)
        shutil.copyfile(sources[0],out/(suite+'.json'))
    release(local,out)
