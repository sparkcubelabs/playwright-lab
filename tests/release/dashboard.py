"""Provision a restricted Grafana dashboard of measured run snapshots."""
import json, os, secrets, subprocess, time, urllib.request, urllib.error, base64
from pathlib import Path
from verify import require

def pod(*args,env=None):
    return subprocess.check_output(['podman',*args],text=True,env=env,timeout=90).strip()

def grafana(image,folder,ops):
    pw=secrets.token_hex(24)
    name='board-grafana-'+secrets.token_hex(10)
    env=dict(os.environ,GF_SECURITY_ADMIN_PASSWORD=pw)
    cid=pod('create','--name',name,'--pull=never','--http-proxy=false','--security-opt=no-new-privileges',
        '-p','127.0.0.1::3000','-e','GF_SECURITY_ADMIN_PASSWORD','-e','GF_ANALYTICS_REPORTING_ENABLED=false',
        '-e','GF_ANALYTICS_CHECK_FOR_UPDATES=false','-e','GF_AUTH_ANONYMOUS_ENABLED=false',
        '-e','GF_PLUGINS_PREINSTALL_DISABLED=true',image,env=env)
    try:
        pod('start',cid)
        host=pod('port',cid,'3000/tcp')
        require(host.startswith('127.0.0.1:') and host[10:].isdigit(),'Unexpected Grafana binding')
        base='http://'+host
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        def api(path,payload=None,auth=True):
            headers={'Content-Type':'application/json'}
            if auth:headers['Authorization']='Basic '+base64.b64encode(('admin:'+pw).encode()).decode()
            req=urllib.request.Request(base+path,None if payload is None else json.dumps(payload).encode(),headers)
            with opener.open(req,timeout=5) as r:return json.load(r)
        for _ in range(60):
            try:
                if api('/api/health',auth=False)['database']=='ok':break
            except (OSError,ValueError,KeyError):pass
            time.sleep(1)
        else:raise ValueError('Grafana unavailable')
        panels=[]
        for i,k in enumerate(('read','write')):
            content=' | '.join(f'{label} {ops["k6"][k][field]:.2f} ms' for label,field in [('p50','med'),('p95','p(95)'),('p99','p(99)')])
            panels.append(dict(id=i+1,title=k.title()+' latency',type='text',gridPos=dict(x=0,y=i*5,w=24,h=5),options=dict(mode='markdown',content=content)))
        dashboard=dict(uid='board-baseline',title='Release board · measured snapshot',schemaVersion=39,panels=panels)
        receipt=api('/api/dashboards/db',{'dashboard':dashboard,'overwrite':False})
        require(receipt['uid']==dashboard['uid'],'Dashboard creation failed')
        path='/api/dashboards/uid/board-baseline'
        try:api(path,auth=False)
        except urllib.error.HTTPError as error:require(error.code in (401,403),'Unexpected anonymous response')
        else:raise ValueError('Anonymous access allowed')
        saved=api(path)['dashboard']
        require([p['options']['content'] for p in saved['panels']]==[p['options']['content'] for p in panels],'Dashboard metrics mismatch')
        (folder/'dashboard.json').write_text(json.dumps(saved,indent=2))
        version=api('/api/health')['version']
    finally:
        pod('rm','-f','--volumes',cid)
        require(subprocess.run(['podman','container','exists',cid]).returncode==1,'Grafana cleanup')
    return dict(version=version,anonymous='denied',matched=2,cleanup='REMOVED')
