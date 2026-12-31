import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';

async function bundle(entry) {
  const result = await build({ entryPoints: [entry], write: false, bundle: true, format: 'cjs' });
  return result.outputFiles[0].text;
}
for (const host of ['wx', 'tt', 'xhs']) {
  let now = 1000;
  const levels = [];
  const device = { createCanvas() {}, vibrateShort({ type }) { levels.push(type); } };
  const runtime = { exports: {} };
  runInNewContext(await bundle('assets/scripts/platform.ts'), {
    [host]: host === 'xhs' ? { miniTool: device } : device, Date: { now: () => now }, module: runtime,
  });
  for (const event of ['golden','hurt','perfect','blast','evolution','prism','victory']) {
    runtime.exports.platform.haptic(event);
    now += 119;
    runtime.exports.platform.haptic(event);
    now++;
  }
  assert.deepEqual(levels, ['light','medium','heavy','medium','medium','heavy']);
}
const wx = {};
const mod = { exports: {} };
runInNewContext(await bundle('assets/scripts/platform.ts'), { wx, module: mod, setTimeout, clearTimeout });
const { platform, WX_AD_UNIT_IDS } = mod.exports;
let grants = 0, cancels = 0, shows = 0, shares = 0;
let close, fail;
wx.shareAppMessage = () => { shares++; };
wx.createRewardedVideoAd = () => ({
  show: async () => { shows++; },
  onClose(fn) { close = fn; },
  onError(fn) { fail = fn; },
});
const request = () => platform.requestReward('revive', () => grants++, () => cancels++);
assert.equal(platform.rewardMode('revive'), 'unavailable');
request();
assert.equal(shows, 0);
WX_AD_UNIT_IDS.revive = 'adunit-test';
request();
request();
assert.equal(shows, 1);
close({ isEnded: false });
close({ isEnded: true });
request();
close();
request();
fail();
close({ isEnded: true });
assert.equal(grants, 0);
assert.equal(cancels, 4);
request();
close({ isEnded: true });
close({ isEnded: true });
assert.equal(grants, 1);
assert.equal(shares, 0);
let handle, writes = 0, cloud = [], pictures = 0;
const labels = [];
const ctx = new Proxy({ fillText(s) { labels.push(s); } }, { get: (t,k) => t[k] || (() => {}) });
const board = {
  onMessage(fn) { handle = fn; },
  getSharedCanvas: () => ({ width: 628, height: 600, getContext: () => ctx }),
  getUserCloudStorage({ success }) { success({ KVDataList: cloud }); },
  setUserCloudStorage({ KVDataList, success }) { cloud = KVDataList; writes++; success(); },
  getFriendCloudStorage({success}) {
    success({data: [
      {nickname: '摊主甲', KVDataList: [{key:'max_fed', value:'3'}]},
      {nickname: '摊主乙', avatarUrl: 'avatar', KVDataList: cloud},
    ]});
  },
  createImage() { pictures++; return {}; },
};
runInNewContext(await bundle('wx/open-data.ts'), {wx:board});
for (const fed of [53, 8, 53]) handle({type: 'score', best:{ fed, coins: 2 }});
assert.equal(writes, 1);
handle({type:'show'});
assert.ok(labels.indexOf('摊主乙') >= 0 && labels.indexOf('摊主乙') < labels.indexOf('摊主甲'));
assert.ok(labels.includes('喂饱 53 人'));
assert.equal(pictures, 1);
handle({type:'hide'});
board.getFriendCloudStorage = ({fail}) => fail();
handle({type:'show'});
assert.ok(labels.at(-1).includes('暂不可用'));
console.log('微信激励回调、重复领取保护、好友榜绘制与最高分测试通过');

let message;
wx.getOpenDataContext = () => ({postMessage(value) { message = value; }});
let localRead = false;
platform.loadLocalRank = () => { localRead = true; return []; };
platform.reportScore({fed: 77, coins: 18, grade:'A', difficulty:0, title:'夜市'});
assert.equal(localRead, false, '微信端不得再读取本机榜');
assert.equal(message.best.fed, 77);
const privacy = {exports:{}};
let onNeed;
runInNewContext(await bundle('wx/privacy.ts'), {module:privacy});
privacy.exports.bindPrivacy({onNeedPrivacyAuthorization(fn){onNeed = fn;}}, () => false);
const events = [];
onNeed(({event})=>events.push(event), {referrer:'authorize'});
assert.equal(privacy.exports.privacyVisible(),true);
assert.equal(events.length,0,'用户操作前不得同意隐私授权');

// 在同一份 UI 状态中实际触发隐私层的两个按钮，确认关闭不会误授权。
const privacyUi = {exports:{}};
const testBuild = await build({
  stdin: {contents: "export * from './wx/privacy'; export {ui, uiDown, uiUp} from './wx/ui';", resolveDir: process.cwd()},
  write:false, bundle:true, format:'cjs',
});
runInNewContext(testBuild.outputFiles[0].text, {module:privacyUi});
const view = privacyUi.exports;
const fake = new Proxy({}, {get:(t,k) => t[k] || (()=>{})});
Object.assign(view.ui, {H:1624, ctx:new Proxy({
  measureText:s=>({width:s.length*20}),createLinearGradient:()=>fake,
}, {get:(t,k)=>t[k] || (()=>{})})});
view.bindPrivacy({onNeedPrivacyAuthorization(fn) {onNeed=fn;}},()=>false);
for (const [x,expected] of [[190,'disagree'],[540,'agree']]) {
  const result=[];
  onNeed(({event})=>result.push(event));
  view.renderPrivacy();
  view.renderPrivacy();
  assert.deepEqual(result,['exposureAuthorization']);
  view.uiDown(x,1025);
  view.uiUp();
  assert.deepEqual(result,['exposureAuthorization',expected]);
  assert.equal(view.privacyVisible(),false);
}
console.log('微信隐私指引同意与拒绝分支通过');
