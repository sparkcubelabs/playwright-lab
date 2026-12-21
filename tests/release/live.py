"""Extend only the disposable probe, keeping the original 49 application checks intact."""
from pathlib import Path
import os, sys, shutil, secrets, subprocess
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'board-lab'))
sys.argv=[sys.argv[0],'--application']
import runtime
original=runtime.command

def extended(folder,env,*cmd,timeout=90):
    if cmd[:2]!=('node','exercise.mjs'):
        return original(folder,env,*cmd,timeout=timeout)
    target=folder/'exercise.mjs'
    anchor='  console.log(JSON.stringify({ checks }));'
    src=target.read_text()
    if src.count(anchor)!=1:
        raise ValueError('Unexpected application harness')
    target.write_text(src.replace(anchor,"  await (await import('./operations.mjs')).operations({base:service.base,accounts,qa,owner,out});\n"+anchor))
    for name in ('operations.mjs','mobile.mjs','collection.mjs','workload.js'):
        shutil.copyfile(HERE/name,folder/name)
    tag='board-load-'+secrets.token_hex(14)
    settings=dict(env,BOARD_K6_NAME=tag,BOARD_HOME=os.environ['HOME'],
                  BOARD_XDG=os.environ.get('XDG_RUNTIME_DIR','/run/user/'+str(os.getuid())),
                  BOARD_K6_IMAGE=os.environ.get('BOARD_K6_IMAGE',''))
    if 'LAB_WEBKIT_WS' in os.environ:
        settings['LAB_WEBKIT_WS']=os.environ['LAB_WEBKIT_WS']
    if env['PLAYWRIGHT_BROWSERS_PATH'] != '0':
        settings['PLAYWRIGHT_BROWSERS_PATH']=str(Path(env['PLAYWRIGHT_BROWSERS_PATH']).expanduser().resolve())
    try:
        return original(folder,settings,*cmd,timeout=420)
    finally:
        if settings['BOARD_K6_IMAGE']:
            code=subprocess.run(['podman','container','exists',tag]).returncode
            if code==0:
                subprocess.run(['podman','rm','-f',tag],check=True)
            elif code!=1:
                raise ValueError('Cannot confirm k6 cleanup')

if __name__=='__main__':
    runtime.command=extended
    sys.exit(runtime.main())
