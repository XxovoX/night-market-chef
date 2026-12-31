import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';

async function bundle(entry) {
  const result = await build({ entryPoints: [entry], write: false, bundle: true, format: 'cjs' });
  return result.outputFiles[0].text;
}

// 1. 抖音录屏（最短 3 秒 + Android 500ms 防连调锁）、侧边栏复访与官方托管排行榜测试
let nowMs = 10000;
const FakeDate = class extends Date {
  static now() { return nowMs; }
};

let startCb, stopCb, errorCb;
let startCalls = 0, stopCalls = 0;
let sharedPayload = null;
const clips = [];
let clipResult;
let held = false;
let navigatedScene = '';
let loginCalls = 0;
let submittedRank = null;
let openedRank = null;

const tt = {
  createCanvas() { return {}; },
  getGameRecorderManager() {
    return {
      pause() { held = true; },
      resume() { held = false; },
      recordClip({timeRange}) { clips.push([...timeRange]); },
      clipVideo(opts) { clipResult = opts; },
      onStart(fn) { startCb = fn; },
      onStop(fn) { stopCb = fn; },
      onError(fn) { errorCb = fn; },
      start() { startCalls++; startCb?.(); },
      stop() { stopCalls++; stopCb?.({ videoPath: '/tmp/clip.mp4' }); },
    };
  },
  getLaunchOptionsSync() {
    return { launch_from: 'homepage', location: 'sidebar_card' };
  },
  checkScene({ scene, success }) {
    if (scene === 'sidebar') success({ isExist: true });
  },
  navigateToScene({ scene, success }) {
    navigatedScene = scene;
    success?.();
  },
  shareAppMessage(opts) {
    sharedPayload = opts;
    opts.success?.();
  },
  login({ success }) {
    loginCalls++;
    success?.({ code: 'mock-code' });
  },
  setImRankData(opts) {
    submittedRank = opts;
    opts.success?.();
  },
  getImRankList(opts) {
    openedRank = opts;
    opts.success?.();
  },
};

const ttMod = { exports: {} };
runInNewContext(await bundle('wx/tt-platform.ts'), {
  tt,
  Date: FakeDate,
  module: ttMod,
  exports: ttMod.exports,
  setTimeout,
  clearTimeout,
});

const api = ttMod.exports;
let sidebarEntered = 0;
api.ttInit(() => { sidebarEntered++; });
assert.equal(sidebarEntered, 1, '侧边栏冷启动应触发欢迎回调');
assert.equal(api.ttFromSidebar(), true);
assert.equal(api.ttSidebarAvailable(), true);
assert.equal(api.ttOpenSidebar(), true);
assert.equal(navigatedScene, 'sidebar');

// 短于 3 秒的录屏不允许发视频
assert.equal(api.ttStartRecording(), true);
nowMs += 1500;
api.ttStopRecording();
assert.equal(api.ttCanShareVideo(), false);
assert.equal(api.ttShareVideo('测试标题'), 'too_short');

// 停录后 500ms 内禁止立刻重新开录（防 Android 丢片）
nowMs += 200;
assert.equal(api.ttStartRecording(), false);

// 超过 500ms 后允许开录，满 3 秒后可发抖音视频
nowMs += 400;
assert.equal(api.ttStartRecording(), true);
assert.equal(startCalls, 2);
nowMs += 4200;
api.ttStopRecording();
assert.equal(stopCalls, 2);
assert.equal(api.ttCanShareVideo(), true);
assert.equal(api.ttShareVideo('一局喂饱 88 人'), 'shared');
assert.equal(sharedPayload.channel, 'video');
assert.equal(sharedPayload.extra.videoPath, '/tmp/clip.mp4');

nowMs += 600;
api.ttStartRecording();
api.ttSyncRecording(20, true);
assert.equal(held, true);
api.ttHighlight('evolution');
api.ttSyncRecording(90, true);
assert.equal(held, false);
assert.equal(clips.length, 1, '选卡停录后应在恢复战斗时记录首次进化');
for (const event of ['hurt','evolution','evolution','blast','golden','victory']) api.ttHighlight(event);
assert.deepEqual(clips, [[6,3],[6,3],[6,1]]);
nowMs += 200000;
api.ttStopRecording();
assert.equal(clipResult.path, '/tmp/clip.mp4');
clipResult.success({videoPath: '/tmp/highlight.mp4'});
assert.equal(api.ttVideoLabel(), '发抖音晒高光');
api.ttShareVideo('高光');
assert.equal(sharedPayload.extra.videoPath, '/tmp/highlight.mp4');
nowMs += 600;
api.ttStartRecording();
nowMs += 25000;
api.ttHighlight('golden');
api.ttStopRecording();
clipResult.fail();
api.ttShareVideo('原片');
assert.equal(sharedPayload.extra.videoPath, '/tmp/clip.mp4');

// 官方托管排行榜：先 tt.login，再上报分数和打开榜单，不重复登录
assert.equal(await api.ttSubmitRank(88, 456), true);
assert.equal(loginCalls, 1);
assert.equal(submittedRank.value, '88456');
assert.equal(submittedRank.zoneId, 'default');
let statusMsg = '';
assert.equal(await api.ttOpenRank((m) => { statusMsg = m; }), true);
assert.equal(loginCalls, 1, '已登录后不重复调用 tt.login');
assert.equal(openedRank.relationType, 'all');
assert.ok(statusMsg.includes('抖音'));

// 2. 抖音激励视频广告回调守卫（未配置隐藏；未看完不发奖；看完仅发一次）
const platMod = { exports: {} };
let grants = 0, cancels = 0, shows = 0;
let closeAd, failAd;
tt.createRewardedVideoAd = () => ({
  show: async () => { shows++; },
  load: async () => {},
  onClose(fn) { closeAd = fn; },
  onError(fn) { failAd = fn; },
});
runInNewContext(await bundle('assets/scripts/platform.ts'), {
  tt,
  module: platMod,
  exports: platMod.exports,
  setTimeout,
  clearTimeout,
});
const { platform, TT_AD_UNIT_IDS } = platMod.exports;
assert.equal(platform.isDouyin(), true);
assert.equal(platform.isWechat(), false);
assert.equal(platform.rewardMode('revive'), 'unavailable');
TT_AD_UNIT_IDS.revive = 'tt-ad-test';
assert.equal(platform.rewardMode('revive'), 'ad');
platform.requestReward('revive', () => grants++, () => cancels++);
assert.equal(shows, 1);
closeAd({ isEnded: false });
assert.equal(grants, 0);
assert.equal(cancels, 1);
platform.requestReward('revive', () => grants++, () => cancels++);
closeAd({ isEnded: true });
closeAd({ isEnded: true });
assert.equal(grants, 1);

console.log('抖音小游戏录屏、侧边栏、官方托管排行榜与激励视频测试通过');
