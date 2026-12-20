import {profiles,withDevice,diagnostic} from './mobile.mjs';
import {chromium,webkit,devices,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {collection} from './collection.mjs';
import {join} from 'node:path';
function child(cmd,args,input='',env=process.env){
 return new Promise((resolve,reject)=>{
  const childEnv={...env};
  delete childEnv.LAB_WEBKIT_WS;
  const p=spawn(cmd,args,{env:childEnv,timeout:85000,stdio:['pipe','pipe','pipe']});
  let text='';
  p.stdout.on('data',chunk=>{if(text.length<200000)text+=chunk;});
  p.stderr.resume();p.stdin.on('error',()=>{});p.stdin.end(input);
  p.once('error',reject);p.once('close',code=>code===0?resolve(text):reject(Error('exit '+code)));
 });
}
export async function operations({base,accounts,qa,owner,out}){
 const result={};
 async function task(name,fn){
  let stage=name;
  try{result[name]=await fn(value=>{stage=value;});}
  catch(e){result[name]=diagnostic(e,stage);}
  writeFileSync(join(out,'ops.json'),JSON.stringify(result));
 }
 for(const [name,key,device,scheme] of profiles){
  await task(name,stage=>withDevice({chromium,webkit}[key],devices[device],scheme,async(page,version)=>{
    const errors=[];
    page.on('pageerror',()=>errors.push('page'));
    await page.route('**/*',route=>{
     if(new URL(route.request().url()).origin===base)return route.continue();
     errors.push('external');return route.abort();
    });
    stage('navigation');
    await page.goto(base);
    await page.getByLabel('Login',{exact:true}).fill('outsider');
    stage('keyboard');
    await page.keyboard.press('Tab');
    const pwd=page.getByLabel('Password',{exact:true});
    await expect(pwd).toBeFocused();
    await pwd.fill(accounts.get('outsider').password);
    stage('login');
    await pwd.press('Enter');
    await expect(page.getByRole('heading',{name:'Beta',exact:true})).toBeVisible();
    stage('refresh');
    const [refreshed]=await Promise.all([
      page.waitForResponse(r=>r.url()===base+'/api/v2/projects/2/releases'&&r.request().method()==='GET'),
      page.getByRole('button',{name:'Refresh',exact:true}).tap()
    ]);
    assert.equal(refreshed.status(),200);
    await expect(page.getByRole('button',{name:'Refresh',exact:true})).toBeEnabled();
    stage('width');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    stage('axe');
    const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    stage('screenshot');
    await page.screenshot({path:join(out,name+'.png'),fullPage:true,animations:'disabled'});
    stage('logout');
    await page.getByRole('button',{name:'Sign out · outsider'}).tap();
    await expect(page.getByLabel('Login',{exact:true})).toBeVisible();
    stage('browser-errors');
    assert.equal(errors.length,0);
    return {device,scheme,version,passes:scan.passes.length,violations:scan.violations.map(v=>v.id),incomplete:scan.incomplete.map(v=>v.id)};
  },stage));
 }
 await task('postman',async()=>{
  const data=collection(base,accounts);
  const file='board.postman_collection.json',report='local-report.json';
  writeFileSync(file,JSON.stringify(data),{mode:0o600});
  try{
   const version=(await child('postman',['--version'])).match(/\d+\.\d+\.\d+/)?.[0];
   assert.ok(version);
   await child('postman',['collection','run',file,'-r','json','--reporter-json-export',report,'--reporter-json-structure','newman']);
   const run=JSON.parse(readFileSync(report,'utf8')).run;
   assert.equal(run.failures.length,0);
   assert.equal(run.executions.length,data.item.length);
   for(const [i,e] of run.executions.entries()){
    assert.equal(e.item.name,data.item[i].name);
    assert.equal(e.assertions.length,1);
    assert.ok(!e.assertions[0].error&&!e.assertions[0].skipped);
   }
   return {version,requests:data.item.length,assertions:run.stats.assertions.total,failures:run.failures.length};
  }finally{for(const path of [file,report])rmSync(path,{force:true});}
 });
 await task('k6',async()=>{
  const src=readFileSync('workload.js','utf8').replace('__CONFIG__',JSON.stringify({base,cookie:qa.cookie,csrf:qa.csrf}));
  const image=process.env.BOARD_K6_IMAGE;
  const output=image?await child('podman',['run','--rm','--name',process.env.BOARD_K6_NAME,'--pull=never','--network=host','--cap-drop=ALL','--security-opt=no-new-privileges','--http-proxy=false','-i',image,'run','--quiet','--no-usage-report','-'],src,{...process.env,HOME:process.env.BOARD_HOME,XDG_RUNTIME_DIR:process.env.BOARD_XDG}):await child('k6',['run','--quiet','--no-usage-report','-'],src);
  const data=JSON.parse(output.split('BOARD_RESULT ')[1].split('\n')[0]);
  const {rows}=await owner.query("SELECT count(*)::int AS n FROM candidates WHERE project_id=1 AND build ~ '^ops-[0-9]+$'");
  assert.equal(rows[0].n,12);
  return {...data,created:rows[0].n,vus:2};
 });
}
