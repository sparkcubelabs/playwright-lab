import http from 'k6/http';
import {check} from 'k6';
export const options={vus:2,iterations:20,thresholds:{checks:['rate==1'],http_req_failed:['rate==0']}};
export default function(){
 const response=http.get('http://127.0.0.1:'+__ENV.LAB_PORT+'/api/v2/projects',{cookies:{lab_session:__ENV.LAB_SESSION},tags:{name:'member projects'}});
 check(response,{'member projects':r=>r.status===200 && r.json().length===2});
}
