import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
export function mountDocs(app) {
 const base = resolve('test-results/api-contract');
 const assets = ['swagger-ui.css','swagger-ui-bundle.js'].map(name=>[name,readFileSync(resolve(base,name))]);
 for (const [name,data] of assets) app.get('/docs/'+name,(_,res)=>res.type(name.endsWith('.js')?'js':'css').send(data));
 app.get('/docs/init.js',(_,res)=>res.type('js').send(`
  SwaggerUIBundle({
   dom_id:'#swagger-ui',url:'/openapi.json',validatorUrl:null,
   supportedSubmitMethods:[],queryConfigEnabled:false,persistAuthorization:false
  });
 `));
 app.get('/docs',(_,res)=>{
 res.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
 res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
 <title>Release Board API | Sparkcube Labs</title><link rel="icon" href="data:,">
 <link rel="stylesheet" href="/docs/swagger-ui.css"></head><body>
 <p>Local examples only. No live sessions or database writes.</p><div id="swagger-ui"></div>
 <script src="/docs/swagger-ui-bundle.js"></script><script src="/docs/init.js"></script></body></html>`);
 });
}
