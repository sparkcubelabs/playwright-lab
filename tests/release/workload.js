import http from 'k6/http';
import { check } from 'k6';
import { Trend } from 'k6/metrics';
import exec from 'k6/execution';
const cfg = __CONFIG__;
const read = new Trend('board_read',true);
const write = new Trend('board_write',true);
export const options = {
  vus: 2, iterations: 60, maxDuration: '60s',
  summaryTrendStats: ['med','p(95)','p(99)','max'],
  thresholds: {checks:['rate==1'],http_req_failed:['rate==0']},
};
export default function(){
 const i=exec.scenario.iterationInTest;
 const mutation=i%5===0;
 const options={headers:{Cookie:cfg.cookie,'X-CSRF-Token':cfg.csrf,'Content-Type':'application/json'},redirects:0,timeout:'5s',tags:{name:mutation?'create':'projects'}};
 const res=mutation?http.post(cfg.base+'/api/v2/projects/1/releases',JSON.stringify({title:'Baseline '+i,build:'ops-'+i}),options):http.get(cfg.base+'/api/v2/projects',options);
 (mutation?write:read).add(res.timings.duration);
 check(res,{'expected status and body':r=>mutation?r.status===201&&r.json('build')==='ops-'+i:r.status===200&&r.json('0.role')==='qa'});
}
export function handleSummary(data){
 const m=data.metrics;
 return {stdout:'BOARD_RESULT '+JSON.stringify({read:m.board_read.values,write:m.board_write.values,requests:m.http_reqs.values.count,rate:m.http_reqs.values.rate,correct:m.checks.values.rate,failed:m.http_req_failed.values.rate})+'\n'};
}
