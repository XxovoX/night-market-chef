const cloud = require('wx-server-sdk');
const { createHash } = require('node:crypto');
cloud.init({env: cloud.DYNAMIC_CURRENT_ENV});
const db = cloud.database();
const table = db.collection('chef_scores');

let ready;
async function ensureScores() {
  try { await table.limit(1).get(); }
  catch (error) {
    if (!/not exist|doesn.t exist|不存在|not found|-502005/i.test(String(error))) throw error;
    try { await db.createCollection('chef_scores'); }
    catch (race) { await table.limit(1).get(); }
  }
}
function visible(row, rank, id) {
  return {
    rank, score: row.score, chef: row.chef,
    alias: row._id.slice(-6).toUpperCase(), mine: row._id === id,
  };
}

async function submit(id, {fed, coins, chef}) {
  if (![fed, coins, chef].every(Number.isSafeInteger) || fed < 1 || fed > 99999 ||
      coins < 0 || coins > 999999 || chef < 0 || chef >= 6) throw Error('成绩无效');
  const score = fed * 1000 + Math.min(999, coins);
  const updateBest = () => table.where({_id:id, score:db.command.lt(score)}).update({data:{score, chef}});
  // 并发首局依靠唯一主键去重。更低分永远不能覆盖更高分。
  const prior = await table.where({_id:id}).limit(1).get();
  if (prior.data.length) {
    if (prior.data[0].score < score) await updateBest();
  } else {
    try { await table.add({data:{_id:id, score, chef}}); }
    catch (error) {
      const existing = await table.where({_id:id}).limit(1).get();
      if (!existing.data.length) throw error;
      await updateBest();
    }
  }
  return {ok:true};
}

exports.main = async (event) => {
  const { OPENID, APPID } = cloud.getWXContext();
  if (!OPENID || !APPID) throw Error('请从微信小游戏进入');
  const id = createHash('sha256').update(APPID + ':' + OPENID).digest('hex').slice(0,24);
  if (!ready) ready = ensureScores().catch(error => { ready = undefined; throw error; });
  await ready;
  if (event.action === 'submit') return submit(id, event);
  if (event.action !== 'list') throw Error('不支持的操作');
  const [top, own] = await Promise.all([
    table.where({_openid:db.command.exists(false)}).orderBy('score','desc').limit(100).get(),
    table.where({_id:id}).limit(1).get(),
  ]);
  let rank = 0;
  const list = top.data.map((row, i) => {
    if (i === 0 || row.score !== top.data[i-1].score) rank = i + 1;
    return visible(row, rank, id);
  });
  let mine = list.find(row => row.mine) || null;
  if (!mine && own.data.length) {
    const record = own.data[0];
    const above = await table.where({_openid:db.command.exists(false),score:db.command.gt(record.score)}).count();
    mine = visible(record, above.total + 1, id);
  }
  return {list, mine};
};
