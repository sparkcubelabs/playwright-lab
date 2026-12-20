import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {api,operations,url} from './reference.mjs';

// The preview handles only the JSON Schema keywords used by this draft.
export function valid(s,v){
 if(s.$ref)return valid(api.components.schemas[s.$ref.split('/').at(-1)],v);
 if(s.oneOf)return s.oneOf.filter(x=>valid(x,v)).length===1;
 if(s.enum&&!s.enum.includes(v))return false;
 switch(s.type){
 case 'null':return v===null;
 case 'boolean':return typeof v==='boolean';
 case 'integer':return Number.isInteger(v)&&v>=s.minimum&&v<=s.maximum;
 case 'string':return typeof v==='string'&&[...v].length>=(s.minLength??0)&&[...v].length<=(s.maxLength??Infinity)&&(!s.pattern||new RegExp(s.pattern,'u').test(v));
 case 'array':return Array.isArray(v)&&v.every(item=>valid(s.items,item));
 case 'object':return v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>Object.hasOwn(s.properties,k))&&s.required.every(k=>Object.hasOwn(v,k)&&valid(s.properties[k],v[k]));
 default:throw Error('Unsupported schema');
 }
}
export async function start(port=0){
 const {requests,filters}=await import('./requests.mjs');
 const {mountDocs}=await import('./docs.mjs');
 const express=createRequire(resolve('apps/backend/package.json'))('express');
 const app=express();
 app.disable('x-powered-by');
 app.disable('etag');
 app.use((req,res,next)=>{
 if(req.headers.host!=='127.0.0.1:'+req.socket.localPort||req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return res.sendStatus(403);
 res.set('Cache-Control','no-store');
 next();
 });
 mountDocs(app);
 app.get('/openapi.json',(_,res)=>res.json(api));
 for(const op of operations){
 const route=op.path.replace(/\{(\w+)\}/g,':$1');
 app[op.method](route,(req,res)=>{
 const fail=n=>res.status(n).type('application/problem+json').json(op.responses[n].content['application/problem+json'].example);
 if(op.security[0]?.csrf&&req.get('X-CSRF-Token')!=='fixture-only')return fail(403);
 if(req.path!==url(op))return fail(404);
 const keys=op.parameters.filter(p=>p.in==='query');
 if(keys.length&&!filters.safeParse(req.query).success)return fail(400);
 const send=()=>{
 if(op.operationId==='putDecision'){
 const etag=req.get('If-Match');
 if(etag===undefined)return fail(428);
 if(!valid(op.parameters.find(p=>p.name==='If-Match').schema,etag))return fail(400);
 if(etag!=='"p1-r1-e1-v0"')return fail(412);
 if(req.body.kind==='revoke')return fail(409);
 }
 const code=Object.keys(op.responses).find(c=>c.startsWith('2'));
 const ok=op.responses[code];
 for(const [k,h] of Object.entries(ok.headers??{}))res.set(k,h.example);
 res.status(Number(code));
 if(!ok.content)return res.end();
 res.json(ok.content['application/json'].example);
 };
 if(!op.requestBody)return send();
 if(!req.is('application/json'))return fail(415);
 express.json({limit:16384,inflate:false})(req,res,err=>{
 if(err)return fail([413,415].includes(err.status)?err.status:400);
 if(!requests[op.operationId].safeParse(req.body).success)return fail(400);
 if(op.operationId==='login'&&(req.body.login!=='fixture'||req.body.password!=='fixture-only'))return fail(401);
 send();
 });
 });
 }
 const server=app.listen(port,'127.0.0.1');
 await once(server,'listening');
 return server;
}
if(import.meta.main){
 await start(4179);
 console.log('Synthetic examples only at http://127.0.0.1:4179/docs — Ctrl+C to stop');
}
