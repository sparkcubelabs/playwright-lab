import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import assert from 'node:assert/strict';
import {Client} from 'pg';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {openBoard} from './dist/storage/board.js';
import {launch} from './service.mjs';
import {operations} from './reference.mjs';
import {valid} from './preview.mjs';

const [host,started,out]=process.argv.slice(2);
assert.match(host,/^\/tmp\/lab405c3-[\w-]+\/socket$/);
const config={host,database:'lab_smoke',port:5432,ssl:false,statement_timeout:10000,connectionTimeoutMillis:5000};
const owner=new Client({...config,user:'lab_owner'});
const app=new Client({...config,user:'lab_app'});
let idle=0,now=Date.now(),service,browser;
const board=openBoard(host,'lab_smoke',()=>idle++);
const accounts=new Map(['qa','dev','review','second','outsider'].map((login,index)=>[login,{id:index+1,password:randomBytes(24).toString('hex')}]));
const checks=[],seen=new Set();
Error.stackTraceLimit=20;
let stage='setup';
async function run(label,fn){stage=label;await fn();checks.push(label);}
const query=async (sql,args)=>(await app.query(sql,args)).rows;
const auth='/api/v2/auth', projects='/api/v2/projects',list=projects+'/1/releases';
async function call(actor,method,path,code,body,extra={}){
 const headers={};
 if(actor){headers.Cookie=actor.cookie;headers['X-CSRF-Token']=actor.csrf;}
 if(body)headers['Content-Type']='application/json';
 const response=await fetch(service.base+path,{method,headers:{...headers,...extra},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(8000)});
 assert.equal(response.status,code);
 const op=operations.find(o=>o.method.toUpperCase()===method&&new RegExp('^'+o.path.replace(/\{\w+\}/g,'[^/]+')+'$').test(path.split('?')[0]));
 assert.ok(op);
 const expected=op.responses[code];
 assert.ok(expected);
 const data=code===204?null:await response.json();
 if(data){
  const media=code>=400?'application/problem+json':'application/json';
  assert.ok(response.headers.get('content-type').startsWith(media));
  assert.ok(valid(expected.content[media].schema,data));
  if(code>=400)assert.equal(data.status,code);
 }
 if(code<400)seen.add(op.operationId);
 return {data,etag:response.headers.get('etag'),location:response.headers.get('location'),cookie:response.headers.get('set-cookie')};
}
async function login(login,old){
 const result=await call(old,'POST',auth+'/login',200,{login,password:accounts.get(login).password});
 assert.match(result.cookie,/HttpOnly/i);assert.match(result.cookie,/SameSite=Strict/i);
 return {cookie:result.cookie.split(';')[0],csrf:result.data.csrfToken};
}
const get=(actor,path)=>call(actor,'GET',path,200);
try{
 await owner.connect();
 assert.equal((await owner.query('SELECT extract(epoch from pg_postmaster_start_time())::text AS started')).rows[0].started,started);
 await owner.query('GRANT SELECT ON projects TO lab_app');
 await app.connect();
 service=await launch({board,query,accounts,clock:()=>now});
 let qa,dev,review,other,outsider,r,d,tag;
 const input={build:'lab-417',title:'Review 100%_ready'};
 await run('anonymous',()=>call(null,'GET',projects,401));
 await run('bad-login',()=>call(null,'POST',auth+'/login',401,{login:'qa',password:'incorrect'}));
 await run('expiry',async()=>{const old=await login('qa');now+=900001;await call(old,'GET',auth+'/me',401);});
 await run('rotation',async()=>{
  const old=await login('qa');qa=await login('qa',old);assert.notEqual(old.cookie,qa.cookie);
  await call(old,'GET',auth+'/me',401);assert.equal((await get(qa,auth+'/me')).data.id,1);
 });
 await run('roles',async()=>{
  dev=await login('dev');review=await login('review');other=await login('second');outsider=await login('outsider');
  assert.deepEqual((await get(qa,projects)).data.map(p=>p.role),['qa','viewer']);
  assert.deepEqual((await get(outsider,projects)).data.map(p=>p.id),[2]);
 });
 await run('csrf',()=>call(qa,'POST',list,403,input,{'X-CSRF-Token':'wrong'}));
 await run('hidden',()=>call(outsider,'POST',list,404,input));
 await run('viewer',()=>call(qa,'POST',projects+'/2/releases',403,input));
 await run('invalid-body',()=>call(qa,'POST',list,400,{...input,actor:1}));
 await run('create',async()=>{const result=await call(qa,'POST',list,201,input);r=list+'/'+result.data.id;assert.equal(result.location,r);assert.equal(result.data.decision.status,'blocked');});
 await run('duplicate',()=>call(qa,'POST',list,409,input));
 await run('search',async()=>assert.deepEqual((await get(qa,list+'?q=%25_READY&status=blocked')).data.map(row=>row.build),[input.build]));
 const approve={kind:'approve'};
 const decide=(actor,body,code,etag)=>call(actor,'PUT',r+'/decision',code,body,etag?{'If-Match':etag}:{});
 await run('precondition',()=>decide(review,approve,428));
 await run('blocked',async()=>{tag=(await get(review,r+'/decision')).etag;await decide(review,approve,409,tag);});
 await run('passed',()=>call(qa,'PUT',r+'/checks/unit',200,{result:'passed'}));
 await run('stale',async()=>{await decide(review,approve,412,tag);tag=(await get(review,r+'/decision')).etag;});
 await run('approve',async()=>{const result=await decide(review,approve,200,tag);assert.equal(result.data.status,'approved');tag=result.etag;});
 await run('revoke',()=>decide(other,{kind:'revoke',reason:'new evidence'},200,tag));
 await run('report',async()=>{
  const result=await call(qa,'POST',r+'/defects',201,{title:'Mobile layout',blocking:true,severity:'low'});
  d=r+'/defects/'+result.data.id;assert.equal(result.location,d);
  assert.equal((await get(dev,r+'/defects')).data.length,1);
 });
 await run('claim',()=>call(dev,'PATCH',d,200,{kind:'claim'}));
 await run('submit',()=>call(dev,'PATCH',d,200,{kind:'submit',reference:'fixture-1'}));
 await run('verify',async()=>{await call(qa,'PATCH',d,200,{kind:'verify'});tag=(await get(review,r+'/decision')).etag;});
 await run('reopen',async()=>{await call(qa,'PATCH',d,200,{kind:'reopen'});await decide(review,approve,412,tag);assert.equal((await get(review,r)).data.decision.blockers,1);});
 await run('audit',async()=>assert.deepEqual((await get(qa,r+'/audit')).data.map(e=>e.action),['createCandidate','recordCheck','approve','revoke','report','claim','submit','verify','reopen']));
 await run('logout',async()=>{await call(other,'POST',auth+'/logout',204);await call(other,'GET',auth+'/me',401);});
 await run('inventory',()=>assert.equal(seen.size,14));
 stage='chromium';
 browser=await chromium.launch();
 for(const [width,height,colorScheme] of [[1280,900,'light'],[360,800,'dark']]){
  await run('dashboard-'+width,async()=>{
   const context=await browser.newContext({viewport:{width,height},colorScheme,hasTouch:width<500,isMobile:width<500});
   try{
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.name));
    await page.goto(service.base);
    await expect(page.getByRole('status')).toHaveText('Sign in to continue.');
    await context.addCookies([{name:'lab_session',value:qa.cookie.split('=')[1],url:service.base,httpOnly:true,sameSite:'Strict'}]);
    await page.reload();
    await expect(page.getByRole('heading',{name:input.title})).toBeVisible();
    const totals=page.locator('#totals');
    const counts=(await query("SELECT count(*) FILTER(WHERE result='passed') AS passed,count(*) AS checks FROM candidate_checks WHERE mandatory AND project_id=1"))[0];
    const blocks=(await query("SELECT count(*) AS n FROM defects WHERE blocking AND state<>'verified' AND project_id=1"))[0];
    const text=counts.passed+' of '+counts.checks+' mandatory checks passed · '+blocks.n+(Number(blocks.n)===1?' blocking defect':' blocking defects');
    await expect(totals).toHaveText(text);
    const search=page.getByRole('searchbox');
    await search.fill('%_READY');
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('status')).toHaveText('1 release');
    await expect(totals).toHaveText(text);
    await expect(page.getByRole('heading',{name:input.title})).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    writeFileSync(out+'/axe-'+width+'.json',JSON.stringify({violations:scan.violations.map(v=>v.id),incomplete:scan.incomplete.map(v=>v.id),passes:scan.passes.length}));
    assert.deepEqual(scan.violations.map(v=>v.id),[]);
    await page.screenshot({path:out+'/dashboard-'+width+'.png',fullPage:true,animations:'disabled'});
    await search.fill('');
    await page.getByRole('combobox').selectOption('2');
    await expect(page.getByRole('heading',{name:'Beta'})).toBeVisible();
    await page.route('**/api/v2/projects/2/releases',route=>route.fulfill({status:503,body:'{}'}),{times:1});
    const button=page.getByRole('button',{name:'Refresh'});
    if(width<500)await button.tap();else await button.press('Enter');
    await expect(page.getByRole('status')).toContainText('Refresh to retry');
    await button.click();
    await expect(page.getByRole('heading',{name:'Beta'})).toBeVisible();
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  });
 }
 await browser.close();browser=null;
 if(process.env.LAB_K6){
  await run('k6',async()=>{
   await promisify(execFile)(process.env.LAB_K6,['run','--quiet','--no-usage-report','--summary-export='+out+'/k6.json','load.js'],{
    env:{PATH:process.env.PATH,HOME:process.env.HOME,LAB_PORT:new URL(service.base).port,LAB_SESSION:qa.cookie.split('=')[1]},timeout:45000
   });
  });
 }
 await run('metrics',()=>{
   const rows=service.metrics();
   assert.ok(rows.length>=14);
   for(const row of rows){
    assert.deepEqual(Object.keys(row),['operation','status','count','ms']);
    assert.ok(operations.some(o=>o.operationId===row.operation));
    assert.ok(Number.isInteger(row.status)&&row.count>0);
   }
   writeFileSync(out+'/metrics.json',JSON.stringify(rows,null,2));
   const samples=rows.map(row=>'lab_http_requests_total{operation="'+row.operation+'",status="'+row.status+'"} '+row.count);
   writeFileSync(out+'/requests.prom','# TYPE lab_http_requests_total counter\n'+samples.join('\n')+'\n');
   assert.equal(idle,0);
 });
 console.log(JSON.stringify({checks}));
}catch(error){
 console.log(JSON.stringify({stage,code:error.code??error.name,completed:checks,line:Number(error.stack?.match(/exercise[.]mjs:(\d+)/)?.[1]??0),frames:[...String(error.stack).matchAll(/exercise[.]mjs:(\d+)/g)].map(m=>Number(m[1]))}));process.exitCode=1;
}finally{
 await browser?.close();await service?.close();await board.close();await app.end();await owner.end();
}
