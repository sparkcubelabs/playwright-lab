import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagnostic,withDevice,profiles} from './mobile.mjs';

for (const [name,engine,device,scheme] of profiles) {
  for (const fail of ['none','context','page','axe','close']) {
    test(name+' cleanup at '+fail,async()=>{
      const closed=[];
      const context={
        async newPage(){if(fail==='page')throw Error('page');return {setDefaultTimeout(){}};},
        async close(){closed.push('context');if(fail==='close')throw Error('close');}
      };
      const browser={
        async newContext(options){
          assert.deepEqual(options,{device,colorScheme:scheme});
          if(fail==='context')throw Error('context');
          return context;
        },
        version:()=>engine,
        async close(){closed.push('browser');}
      };
      const attempt=withDevice({launch:async()=>browser},{device},scheme,async(page,version)=>{
        assert.ok(page);
        assert.equal(version,engine);
        await context.newPage();
        if(fail==='axe')throw Error('axe');
        return 'done';
      },()=>{});
      if(fail==='none')assert.equal(await attempt,'done');
      else await assert.rejects(attempt,new RegExp(fail));
      assert.deepEqual(closed,fail==='context'?['browser']:['context','browser']);
    });
  }
}
test('failure summary identifies missing binaries without revealing paths',()=>{
  const result=diagnostic(Error("Executable doesn't exist at /home/private/path"),'launch');
  assert.equal(result.failure,'missing-executable');
  assert.ok(!JSON.stringify(result).includes('private'));
});
test('failure summary never copies arbitrary error text',()=>{
  const result=diagnostic(Error('session=secret'), 'axe');
  assert.equal(result.stage,'axe');
  assert.ok(!JSON.stringify(result).includes('secret'));
});
