import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {chromium,firefox,webkit,devices} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {profiles,withDevice} from './mobile.mjs';
import assert from 'node:assert/strict';

const locked=JSON.parse(readFileSync('package-lock.json','utf8')).packages;
for(const name of ['@playwright/test','playwright','playwright-core','@axe-core/playwright']){
  const path='node_modules/'+name;
  assert.equal(JSON.parse(readFileSync(path+'/package.json','utf8')).version,locked[path].version,'Installed version mismatch '+name);
}
const engines={chromium,firefox,webkit};
const args=process.argv.slice(2);
assert.ok(!args.length || (args.length===1 && args[0]==='--install-browsers'));
if(args.length){
  const result=spawnSync(process.execPath,[resolve('node_modules/playwright/cli.js'),'install','firefox','webkit'],{
    stdio:'inherit',env:{...process.env,PLAYWRIGHT_SKIP_BROWSER_GC:'1'}
  });
  if(result.status!==0) throw result.error??Error('Browser installation failed');
}
const server=createServer((req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"});
  res.end('<!doctype html><html lang="en"><head><title>Device check</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main><h1>Browser check</h1><label>Login<input></label><label>Password<input type="password"></label><button>Refresh</button></main></body></html>');
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
try{
  for(const [name,key,device,scheme] of [...profiles,['desktop','firefox',null,'light']]){
    let stage='start';
    try{
      if(device)assert.ok(devices[device]);
      await withDevice(engines[key],device?devices[device]:{},scheme,async(page,version)=>{
        stage='navigation';
        await page.goto(origin);
        if(device){
          stage='keyboard';
          await page.getByLabel('Login').fill('fixture');
          await page.keyboard.press('Tab');
          assert.ok(await page.getByLabel('Password').evaluate(e=>e===document.activeElement));
          stage='touch';
          await page.getByRole('button').tap();
          stage='axe';
          const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
          assert.ok(scan.passes.length>0);
          assert.deepEqual(scan.violations.map(v=>v.id),[]);
        }
        console.log('PASS',name,key,version);
      },s=>{stage=s;});
    }catch(error){
      console.error('Preflight failed',name,key,stage,error.message.replaceAll(/ws:\/\/[^\s]+/g, "[private endpoint]"));
      process.exitCode=1;
    }
  }
}finally{server.close();server.closeAllConnections();}
