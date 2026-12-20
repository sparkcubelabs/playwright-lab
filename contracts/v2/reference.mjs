import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load = name => readFileSync(new URL(name,import.meta.url),'utf8');
export const api=JSON.parse(load('openapi.json'));
export const operations=Object.entries(api.paths).flatMap(([path,methods])=>Object.entries(methods).map(([method,op])=>({path,method,...op})));
export const sample=op=>op.requestBody?.content['application/json'].example;
export const url=op=>op.path.replace(/\{(\w+)\}/g,(_,k)=>op.parameters.find(p=>p.name===k).example);
export const headers=op=>({
 ...(op.security[0]?.csrf?{'X-CSRF-Token':'fixture-only'}:{}),
 ...(op.requestBody?{'Content-Type':'application/json'}:{}),
 ...Object.fromEntries(op.parameters.filter(p=>p.in==='header').map(p=>[p.name,p.example]))
});
export function generate(){
 const item=operations.map(op=>{
 const code=Object.keys(op.responses).find(c=>c.startsWith('2'));
 const request={method:op.method.toUpperCase(),url:api.servers[0].url+url(op),header:Object.entries(headers(op)).map(([key,value])=>({key,value}))};
 if(op.requestBody)request.body={mode:'raw',raw:JSON.stringify(sample(op),null,2)};
 const exec=['pm.test("Expected status", () => pm.response.to.have.status('+code+'));'];
 if(code!=='204')exec.push('pm.test("JSON response", () => pm.response.to.be.json);');
 for(const [key,h] of Object.entries(op.responses[code].headers??{}))exec.push('pm.test("'+key+'", () => pm.expect(pm.response.headers.get("'+key+'")).to.eql('+JSON.stringify(h.example)+'));');
 return {name:op.operationId,request,event:[{listen:'test',script:{type:'text/javascript',exec}}]};
 });
 return JSON.stringify({info:{name:'Sparkcube Labs | Local API examples only',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',description:'Independent synthetic responses on loopback. No real accounts or persisted writes.'},item},null,2)+'\n';
}
if(import.meta.main){
 if(process.argv[2]==='--write')writeFileSync(new URL('reference.postman_collection.json',import.meta.url),generate());
 else assert.equal(generate(),load('reference.postman_collection.json'),'Regenerate the Postman reference');
}
