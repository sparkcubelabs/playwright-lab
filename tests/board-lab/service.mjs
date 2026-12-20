// Test-only Express adapter. Synthetic principals exist for one disposable restored cluster.
import express from 'express';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {STATUS_CODES} from 'node:http';
import {readFileSync} from 'node:fs';
import {requests,filters} from './requests.mjs';
import {operations} from './reference.mjs';
import {BoardError} from './dist/storage/board.js';

const token = () => randomBytes(32).toString('hex');
const tag = (ref,view) => `"p${ref.project}-r${ref.candidate}-e${view.revision}-v${view.version}"`;
const decision = ({status,revision,version,empty,blockers,outstanding}) =>
  ({status,revision,version,empty,blockers,outstanding});
const summary = view => ({id:view.id,build:view.build,title:view.title,checks:view.checks,decision:decision(view)});
const defect = ({id,title,severity,blocking,state,claimant,fix}) =>
  ({id,title,severity,blocking,state,claimant:claimant===null?null:Number(claimant),fix});
const roles = {createRelease:'qa',recordCheck:'qa',reportDefect:'qa',putDecision:'reviewer'};
const errors = new Map(Object.entries({forbidden:403,hidden:404,duplicate:409,conflict:409,
  invalidReference:400,invalidReason:400,stale:412,required:428}));
const id = value => /^[1-9]\d{0,9}$/.test(value) && Number(value)<=2147483647;
function fail(res,n) {
  return res.status(n).type('application/problem+json').json({type:'about:blank',title:STATUS_CODES[n],status:n});
}
export async function launch({board,query,accounts,clock}) {
  const app=express();
  const sessions=new Map(), counters=new Map();
  const page=readFileSync(new URL('./dashboard.html',import.meta.url));
  app.disable('etag');
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(req.headers.host!=='127.0.0.1:'+req.socket.localPort||
       (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host))return fail(res,403);
    next();
  });
  app.get('/',(_,res)=>res.type('html').send(page));
  for (const op of operations) {
    const name=op.operationId;
    const route=op.path.replace(/\{(\w+)\}/g,':$1');
    app[op.method](route,async (req,res,next)=>{
      const start=performance.now();
      res.on('finish',()=>{
        const key=name+':'+res.statusCode;
        const row=counters.get(key)??{operation:name,status:res.statusCode,count:0,ms:0};
        row.count++;
        row.ms+=Math.round(performance.now()-start);
        counters.set(key,row);
      });
      const sid=req.headers.cookie?.match(/(?:^|; *)lab_session=([\da-f]{64})(?:;|$)/)?.[1];
      let user=sessions.get(sid);
      if(user&&user.until<=clock()){sessions.delete(sid);user=undefined;}
      if(name!=='login'){
        if(!user)return fail(res,401);
        if(op.method!=='get'&&req.get('X-CSRF-Token')!==user.csrfToken)return fail(res,403);
      }
      const ref={actor:user?.id,project:Number(req.params.projectId),candidate:Number(req.params.releaseId)};
      let view,member;
      if(req.params.projectId){
        if(!id(req.params.projectId)||req.params.releaseId&&!id(req.params.releaseId))return fail(res,400);
        [member]=await query('SELECT role FROM memberships WHERE project_id=$1 AND user_id=$2',[ref.project,ref.actor]);
        if(!member)return fail(res,404);
        if(req.params.releaseId)view=await board.read(ref);
        if(req.params.defectId&&!view.defects.some(d=>String(d.id)===req.params.defectId))return fail(res,404);
        if(req.params.checkId&&!view.checks.some(c=>c.key===req.params.checkId))return fail(res,404);
        if(roles[name]&&member.role!==roles[name])return fail(res,403);
        if(name==='changeDefect'&&!['qa','developer'].includes(member.role))return fail(res,403);
      }
      res.locals.ctx={ref,view,user,member,sid};
      if(!op.requestBody)return next();
      if(!req.is('application/json'))return fail(res,415);
      express.json({limit:16384,inflate:false})(req,res,e=>{
        if(e)return fail(res,[413,415].includes(e.status)?e.status:400);
        if(!requests[name].safeParse(req.body).success)return fail(res,400);
        next();
      });
    },async(req,res)=>{
      const {ref,view,user,sid}=res.locals.ctx;
      const body=req.body;
      const profile=u=>({id:u.id,login:u.login,csrfToken:u.csrfToken});
      switch(name){
        case 'login': {
          const record=accounts.get(body.login);
          if(!record||record.password!==body.password)return fail(res,401);
          sessions.delete(sid);
          const fresh=token(),u={id:record.id,login:body.login,csrfToken:token(),until:clock()+900000};
          sessions.set(fresh,u);
          res.cookie('lab_session',fresh,{httpOnly:true,sameSite:'strict',path:'/'});
          return res.json(profile(u));
        }
        case 'me':return res.json(profile(user));
        case 'logout':sessions.delete(sid);res.clearCookie('lab_session',{path:'/'});return res.status(204).end();
        case 'projects':return res.json(await query('SELECT p.id,p.name,m.role FROM projects p JOIN memberships m ON m.project_id=p.id WHERE m.user_id=$1 ORDER BY p.id',[ref.actor]));
        case 'listReleases': {
          if(!filters.safeParse(req.query).success)return fail(res,400);
          const rows=await query('SELECT id FROM candidates WHERE project_id=$1 AND strpos(lower(title),lower($2::text))>0 ORDER BY id',[ref.project,req.query.q??'']);
          const items=[];
          for(const row of rows){
            const one=await board.read({...ref,candidate:row.id});
            if(!req.query.status||one.status===req.query.status)items.push(summary(one));
          }
          return res.json(items);
        }
        case 'createRelease': {
          const candidate=await board.create(ref,body.build,body.title);
          return res.location(req.path+'/'+candidate).status(201).json(summary(await board.read({...ref,candidate})));
        }
        case 'getRelease':return res.json(summary(view));
        case 'listDefects':return res.json(view.defects.map(defect));
        case 'reportDefect':
        case 'changeDefect': {
          const creating=name==='reportDefect';
          const key=creating?await board.report(ref,body):Number(req.params.defectId);
          if(creating)res.location(req.path+'/'+key).status(201);
          else await board.change(ref,key,body);
          return res.json(defect((await board.read(ref)).defects.find(d=>d.id===key)));
        }
        case 'recordCheck': {
          await board.record(ref,req.params.checkId,body.result);
          return res.json((await board.read(ref)).checks.find(c=>c.key===req.params.checkId));
        }
        case 'getDecision':
        case 'putDecision': {
          let current=view;
          if(name==='putDecision'){
            const expected=req.get('If-Match');
            if(expected===undefined)return fail(res,428);
            if(!/^"p\d+-r\d+-e\d+-v\d+"$/.test(expected))return fail(res,400);
            if(expected!==tag(ref,view))return fail(res,412);
            await board.decide(ref,body,{revision:view.revision,version:view.version});
            current=await board.read(ref);
          }
          return res.set('ETag',tag(ref,current)).json(decision(current));
        }
        case 'audit':return res.json((await board.history(ref)).map(e=>({
          id:String(e.id),actor:e.actor_id,projectId:ref.project,releaseId:ref.candidate,
          revision:e.revision,version:e.decision_version,action:e.action,at:e.occurred_at.toISOString()
        })));
        default:throw Error('Missing handler');
      }
    });
  }
  app.use((err,req,res,next)=>{
    if(res.headersSent)return next(err);
    return fail(res,err instanceof BoardError?(errors.get(err.message)??500):500);
  });
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  return {base:'http://127.0.0.1:'+server.address().port,metrics:()=>[...counters.values()],
    close:()=>new Promise(resolve=>server.close(resolve))};
}
