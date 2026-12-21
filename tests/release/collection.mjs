export function collection(base,accounts){
 const item=[];
 function request(name,method,path,code,body,extra='',csrf){
 const header=[];
 if(body)header.push({key:'Content-Type',value:'application/json'});
 if(csrf)header.push({key:'X-CSRF-Token',value:csrf});
 if(name==='approve')header.push({key:'If-Match',value:'{{tag}}'});
 item.push({name,request:{method,url:base+'/api/v2'+path,header,...(body?{body:{mode:'raw',raw:JSON.stringify(body)}}:{})},
 event:[{listen:'test',script:{type:'text/javascript',exec:[`pm.test("${name}",function(){pm.response.to.have.status(${code});${extra}});`]}}]});
 }
 const list='/projects/1/releases',r=list+'/{{rid}}',d=r+'/defects/{{did}}',proof='{{csrf}}';
 function login(role){
 request('login '+role,'POST','/auth/login',200,{login:role,password:accounts.get(role).password},
 `const b=pm.response.json();pm.expect(b.login).to.equal('${role}');pm.collectionVariables.set('csrf',b.csrfToken);`);
 request('identity '+role,'GET','/auth/me',200,null,`pm.expect(pm.response.json().login).to.equal('${role}');`);
 }
 function logout(role){
 request('logout '+role,'POST','/auth/logout',204,null,'',proof);
 request('expired '+role,'GET','/auth/me',401);
 }
 login('qa');
 request('projects','GET','/projects',200,null,"pm.expect(pm.response.json()[0].role).to.equal('qa');");
 request('csrf refusal','POST',list,403,{title:'Denied',build:'bad'},'','wrong');
 request('viewer refusal','POST','/projects/2/releases',403,{title:'Denied',build:'bad'},'',proof);
 request('create','POST',list,201,{title:'Postman',build:'ops-postman'},"pm.collectionVariables.set('rid',pm.response.json().id);",proof);
 request('record','PUT',r+'/checks/unit',200,{result:'passed'},'',proof);
 request('report','POST',r+'/defects',201,{title:'Keyboard',severity:'low',blocking:true},"pm.collectionVariables.set('did',pm.response.json().id);",proof);
 logout('qa');
 login('dev');
 request('claim','PATCH',d,200,{kind:'claim'},'',proof);
 request('submit','PATCH',d,200,{kind:'submit',reference:'fixture-ops'},'',proof);
 logout('dev');
 login('qa');
 request('verify','PATCH',d,200,{kind:'verify'},'',proof);
 request('defects','GET',r+'/defects',200,null,"pm.expect(pm.response.json()[0].state).to.equal('verified');");
 logout('qa');
 login('review');
 request('decision','GET',r+'/decision',200,null,"pm.expect(pm.response.json().status).to.equal('readyForReview');pm.collectionVariables.set('tag',pm.response.headers.get('etag'));");
 request('approve','PUT',r+'/decision',200,{kind:'approve'},"pm.expect(pm.response.json().status).to.equal('approved');",proof);
 request('audit','GET',r+'/audit',200,null,"pm.expect(pm.response.json().some(e=>e.action==='approve')).to.equal(true);");
 request('read','GET',r,200,null,"pm.expect(pm.response.json().decision.status).to.equal('approved');");
 request('list','GET',list,200,null,"pm.expect(pm.response.json().some(e=>e.build==='ops-postman')).to.equal(true);");
 logout('review');
 return {info:{name:'Board local acceptance',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},item};
}
