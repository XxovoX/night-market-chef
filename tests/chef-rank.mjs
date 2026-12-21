import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const players = new Map();
let current = '';
const collection = {
  async add({data}) {
    if (players.has(data._id)) throw Error('duplicate');
    players.set(data._id,data);
  },
  where(filter) {return query(filter);},
  limit(n) {return query({}).limit(n);},
};
function query(filter) {
  let max=Infinity, sorted=false;
  const rows = () => [...players.values()].filter(r => Object.entries(filter).every(([k,v]) =>
    typeof v === 'function' ? v(r[k]) : r[k] === v));
  return {
    limit(n) {max=n;return this;},
    orderBy() {sorted=true;return this;},
    async get() {const data=rows();if(sorted)data.sort((a,b)=>b.score-a.score);return {data:data.slice(0,max)};},
    async count() {return {total:rows().length};},
    async update({data}) {for(const row of rows())Object.assign(row,data);},
  };
}
const cloud = {
  init(){}, getWXContext:()=>({OPENID:current,APPID:'app'}),
  database:()=>({collection:()=>collection,command:{
    lt:n=>x=>x<n, gt:n=>x=>x>n, exists:b=>x=>(x!==undefined)===b,
  }}),
};
const api={};
runInNewContext(readFileSync('cloudfunctions/chefRank/index.js','utf8'),{exports:api,require:name=>name==='wx-server-sdk'?cloud:require(name)});
const list=()=>api.main({action:'list'});
const submit=(fed,coins=99)=>api.main({action:'submit',fed,coins,chef:0,openid:'ignored'});
await assert.rejects(list());
current='first';
assert.equal((await list()).mine,null);
await assert.rejects(submit(-2));
await assert.rejects(submit(2.1));
await Promise.all([submit(100),submit(110),submit(90)]);
assert.equal((await list()).mine.score,110099);
current='second';
await submit(110);
assert.equal((await list()).mine.rank,1);
current='third';
await submit(109,1700);
assert.equal((await list()).mine.score,109999);
assert.equal((await list()).mine.rank,3);
for(let i=0;i<103;i++){current='player-'+i;await submit(120+i);}
current='third';
const result=await list();
assert.equal(result.list.length,100);
assert.equal(result.mine.rank,106);
assert.ok(!JSON.stringify(result).includes('_id'));
console.log('全服榜跨账号、同分并列、并发最高分、前百与个人排名通过');
