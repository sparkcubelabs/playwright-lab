import assert from 'node:assert/strict';
import { Client } from 'pg';
import { openBoard } from './dist/storage/board.js';
import { exerciseBoard } from './board.mjs';

const [host,started] = process.argv.slice(2);
assert.match(host,/^\/tmp\/lab405c3-[\w-]+\/socket$/);
const client = new Client({host,user:'lab_owner',database:'lab_smoke',port:5432,ssl:false,
  statement_timeout:10000,connectionTimeoutMillis:5000});
let idleErrors=0;
const board=openBoard(host,'lab_smoke',()=>idleErrors++);
let stage='adapter-identity';
const checks=[];
async function test(name,fn) {
  stage=name;
  await fn();
  checks.push(name);
}
try {
  await client.connect();
  await test('adapter-identity',async()=>{
    const result=await client.query('SELECT extract(epoch from pg_postmaster_start_time())::text AS started');
    assert.equal(result.rows[0].started,started);
  });
  await exerciseBoard({client,board,test});
  await test('idle-errors',()=>assert.equal(idleErrors,0));
  console.log(JSON.stringify({checks}));
} catch(error) {
  console.log(JSON.stringify({stage,code:error.code ?? error.name,completed:checks,
    line:Number(error.stack?.match(/board[.]mjs:([0-9]+)/)?.[1] ?? 0)}));
  process.exitCode=1;
} finally {
  await board.close();
  await client.end();
}
