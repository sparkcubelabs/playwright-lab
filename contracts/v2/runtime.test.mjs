import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium,expect} from '@playwright/test';
import {api,operations,sample,headers,url} from './reference.mjs';
import {start,valid} from './preview.mjs';
import {requests,filters} from './requests.mjs';

const writes=operations.filter(op=>op.requestBody);
test('all body contracts have independent validators',()=>{
 assert.deepEqual(Object.keys(requests).sort(),writes.map(op=>op.operationId).sort());
});
for(const op of writes){
 const schema=op.requestBody.content['application/json'].schema;
 const check=(input,ok)=>{
   assert.equal(valid(schema,input),ok);
   assert.equal(requests[op.operationId].safeParse(input).success,ok);
 };
 test(op.operationId+' accepts its documented body',()=>check(sample(op),true));
 test(op.operationId+' refuses caller-supplied identity',()=>check({...sample(op),actor:1},false));
 test(op.operationId+' rejects missing required fields',()=>{
   for (const key of Object.keys(sample(op))) {
     const body={...sample(op)};
     delete body[key];
     check(body,false);
   }
 });
 test(op.operationId+' rejects non-object input',()=>{
   for(const v of [null,1,'',true,[]])check(v,false);
 });
}
for(const [i,[name,body,ok]] of [
 ['changeDefect',{kind:'submit',reference:'a'.repeat(200)},true],
 ['changeDefect',{kind:'submit',reference:'a'.repeat(201)},false],
 ['changeDefect',{kind:'claim',reference:'invalid'},false],
 ['putDecision',{kind:'revoke',reason:' '},false],
 ['putDecision',{kind:'revoke',reason:'x'.repeat(500)},true],
 ['putDecision',{kind:'revoke',reason:'x'.repeat(501)},false],
 ['createRelease',{build:'one',title:'🧪'.repeat(160)},true],
 ['createRelease',{build:'one',title:'🧪'.repeat(161)},false],
 ['reportDefect',{title:'broken',severity:'low',blocking:'false'},false],
 ['recordCheck',{result:'PASSED'},false],
 ['login',{login:'qa',password:'x'.repeat(257)},false]
].entries())test('schema parity '+name+' '+i,()=>{
 const op=writes.find(item=>item.operationId===name);
 assert.equal(valid(op.requestBody.content['application/json'].schema,body),ok);
 assert.equal(requests[name].safeParse(body).success,ok);
});
test('release filters reject extra or repeated keys',()=>{
 assert.ok(filters.safeParse({q:'x',status:'blocked'}).success);
 for(const q of [{q:['a','b']},{actor:'qa'},{status:'invalid'},{q:' '}])assert.equal(filters.safeParse(q).success,false);
});
let server,base;
test.before(async()=>{server=await start();base='http://127.0.0.1:'+server.address().port;});
test.after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});
const items=JSON.parse(readFileSync(new URL('reference.postman_collection.json',import.meta.url))).item;
for(const item of items)test('replay Postman request '+item.name,async()=>{
 const op=operations.find(value=>value.operationId===item.name);
 const req=item.request;
 assert.equal(req.url,api.servers[0].url+url(op));
 const h=Object.fromEntries(req.header.map(({key,value})=>[key,value]));
 assert.deepEqual(h,headers(op));
 const response=await fetch(base+url(op),{method:req.method,headers:h,body:req.body?.raw,redirect:'error',signal:AbortSignal.timeout(5000)});
 const code=Object.keys(op.responses).find(c=>c.startsWith('2'));
 assert.equal(response.status,Number(code));
 const success=op.responses[code];
 for(const [key,value] of Object.entries(success.headers??{}))assert.equal(response.headers.get(key),value.example);
 if(code==='204')assert.equal(await response.text(),'');
 else assert.ok(valid(success.content['application/json'].schema,await response.json()));
});
test('Swagger UI renders 14 operations without outbound requests',async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===base)return route.continue();
    errors.push('external: '+u.origin);
    return route.abort();
  });
  const result=await page.goto(base+'/docs');
  assert.equal(result.status(),200);
  await expect(page.locator('.opblock')).toHaveCount(14,{timeout:15000});
  await expect(page.locator('.opblock-patch')).toHaveCount(1);
  await expect(page.locator('.errors-wrapper')).toHaveCount(0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
