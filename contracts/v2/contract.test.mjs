import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {api,operations,generate,sample,headers,url} from './reference.mjs';
import {valid,start} from './preview.mjs';
const schemas=api.components.schemas;
test('exact method and path inventory',()=>{
 const r='/projects/{projectId}/releases', c=r+'/{releaseId}', d=c+'/defects';
 const expected=['POST /auth/login','GET /auth/me','POST /auth/logout','GET /projects','GET '+r,'POST '+r,'GET '+c,'GET '+d,'POST '+d,'PATCH '+d+'/{defectId}','PUT '+c+'/checks/{checkId}','GET '+c+'/decision','PUT '+c+'/decision','GET '+c+'/audit'];
 assert.deepEqual(operations.map(o=>o.method.toUpperCase()+' '+o.path.replace(/^\/api\/v2/,'')).sort(),expected.sort());
 assert.equal(new Set(operations.map(o=>o.operationId)).size,14);
});
test('derived collection remains identical',()=>assert.equal(generate(),readFileSync(new URL('reference.postman_collection.json',import.meta.url),'utf8')));
for(const op of operations)test(op.operationId+' examples and security',()=>{
 assert.deepEqual(op.security,op.operationId==='login'?[]:op.method==='get'?[{session:[]}]:[{session:[],csrf:[]}]);
 if(op.requestBody)assert.ok(valid(op.requestBody.content['application/json'].schema,sample(op)));
 for(const p of op.parameters)assert.ok(valid(p.schema,p.example));
 for(const [code,response] of Object.entries(op.responses)){
 if(code==='204'){assert.equal(response.content,undefined);continue;}
 const error=Number(code)>=400;
 const entry=response.content[error?'application/problem+json':'application/json'];
 assert.ok(valid(entry.schema,entry.example));
 if(error)assert.equal(entry.example.status,Number(code));
 for(const h of Object.values(response.headers??{}))assert.ok(valid(h.schema,h.example));
 }
});
const create={title:'one',build:'A'};
for(const [i,[name,v,ok]] of [
 ['CreateRelease',create,true],['CreateRelease',{...create,title:'  '},false],['CreateRelease',{...create,title:'🧪'.repeat(160)},true],['CreateRelease',{...create,title:'a'.repeat(161)},false],
 ['CreateRelease',{...create,actor:1},false],['CreateRelease',{...create,build:'b'.repeat(101)},false],
 ['Change',{kind:'submit'},false],['Change',{kind:'submit',reference:'fix'},true],['Change',{kind:'verify',reference:'fix'},false],
 ['Decide',{kind:'approve',reason:'extra'},false],['Decide',{kind:'revoke',reason:' '},false],['Decide',{kind:'revoke',reason:'review'},true],
 ['Report',{title:'bug',severity:'low',blocking:'false'},false],['Record',{result:'PASSED'},false],['Record',{result:'failed'},true],
 ['Login',{login:'a',password:''},false],['Login',null,false]
].entries())test('boundary '+i+' '+name,()=>assert.equal(valid(schemas[name],v),ok));
function requestExample(base, op) {
  return fetch(base + url(op), {
    method: op.method.toUpperCase(),
    headers: headers(op),
    body: JSON.stringify(sample(op)),
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
}

test('changeDefect transmits PATCH with the expected path, body and CSRF header', async () => {
  const op = operations.find(o => o.operationId === 'changeDefect');
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({method: req.method, path: req.url, csrf: req.headers['x-csrf-token'], body}));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const res = await requestExample('http://127.0.0.1:' + server.address().port, op);
    assert.equal(res.status, 200, 'PATCH rejected by HTTP server');
    assert.deepEqual(await res.json(), {
      method: 'PATCH',
      path: '/api/v2/projects/1/releases/1/defects/1',
      csrf: 'fixture-only',
      body: JSON.stringify({kind: 'claim'}),
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

if(process.argv.includes('--http')||process.env.LAB_406_HTTP==='1'){
 let server,base;
 test.before(async()=>{server=await start();base='http://127.0.0.1:'+server.address().port;});
 test.after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});
 for(const op of operations)test('HTTP '+op.operationId,async()=>{
 const res = await requestExample(base, op);
 const success = Object.keys(op.responses).find(code => code.startsWith('2'));
 assert.equal(res.status, Number(success),
   `${op.operationId} ${op.method.toUpperCase()} ${url(op)} expected ${success}, received ${res.status}`);
 const expected=op.responses[res.status];
 assert.ok(res.ok&&expected);
 for(const [k,h] of Object.entries(expected.headers??{}))assert.equal(res.headers.get(k),h.example);
 if(res.status===204)assert.equal(await res.text(),'');
 else assert.deepEqual(await res.json(),expected.content['application/json'].example);
 });
 const op=operations.find(o=>o.operationId==='putDecision');
 const body=JSON.stringify(sample(op));
 for(const [label,n,data,extra] of [
 ['missing',428,body,{'If-Match':null}],['stale',412,body,{'If-Match':'"p1-r1-e0-v0"'}],['weak',400,body,{'If-Match':'W/"invalid"'}],
 ['conflict',409,'{"kind":"revoke","reason":"changed"}',{}],['invalid',400,'{}',{'If-Match':null}],['csrf first',403,'{',{'X-CSRF-Token':null}],
 ['malformed',400,'{',{}],['oversized',413,'x'.repeat(16385),{}],['media',415,body,{'Content-Type':'text/plain'}]
 ])test('HTTP '+label,async()=>{
 const h={...headers(op),...extra};
 for(const k of Object.keys(h))if(h[k]===null)delete h[k];
 const res=await fetch(base+url(op),{method:'PUT',body:data,headers:h});
 assert.equal(res.status,n);
 assert.match(res.headers.get('content-type'),/^application\/problem\+json/);
 assert.deepEqual(await res.json(),op.responses[n].content['application/problem+json'].example);
 });
}
