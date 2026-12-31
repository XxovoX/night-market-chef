/**
 * 微信端浏览器同构预览验收脚本（Playwright）：
 * 在 390×844 手机视口下逐屏截图（主菜单/各弹窗/局内 HUD/三选一/暂停/结算/小票预览），
 * 并收集控制台报错，确保微信 Canvas 客户端与 web.ts 版体验一致。
 * 用法：node build-wx.mjs && node tests/wx-preview.mjs
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const outDir = process.env.WX_SHOT_DIR || join(root, '.workbuddy', 'wx-shots');
mkdirSync(outDir, { recursive: true });
const port = 41000 + process.pid % 10000;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: join(root, 'dist-wx-preview'), stdio: 'ignore' });
// 同机多端构建时，预览服务可能晚于浏览器启动。
async function waitForPreview() {
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null) break;
    try { if ((await fetch(`http://127.0.0.1:${port}/`, { method: 'HEAD' })).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw Error('微信预览服务未启动，请检查 Python 和 dist-wx-preview');
}

let browser;
try {
await waitForPreview();
browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('CONSOLE: ' + m.text());
});

const shots = [];
async function shot(name) {
  const p = join(outDir, `${name}.png`);
  await page.screenshot({ path: p });
  shots.push(p);
}
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await wait(1000);
await shot('00-updates');
assert.equal(await page.evaluate(()=>window.__wxGame.modal), 'updates');
await page.keyboard.press('Escape');
await page.waitForFunction(()=>window.__wxGame.modal === null);
await wait(150);
await shot('01-menu');
// 缓存命中时图片可能同步加载，再次启动也必须完成初始化。
await page.reload();
await page.waitForFunction(() => window.__wxGame?.ui.hot.some(r => r.h === 112));

assert.equal(await page.evaluate(()=>window.__wxGame.modal), null);
const updatesTap = await page.evaluate(() => {
  const hits = window.__wxGame.ui.hot.filter(r => r.h === 66).sort((a, b) => a.x - b.x);
  const hit = hits[1];
  return { x: (hit.x + hit.w / 2) * 390 / 750, y: (hit.y + hit.h / 2) * 390 / 750 };
});
await page.touchscreen.tap(updatesTap.x, updatesTap.y);
await page.waitForFunction(()=>window.__wxGame.modal === 'updates', null, {timeout:2500});
await page.keyboard.press('Escape');
// 准备一份有金币/有解锁/可改造的存档用于验收各弹窗
await page.evaluate(() => {
  const w = window.__wxGame;
  const s = w.save;
  s.coins = 680;
  s.totalFed = 210;
  s.totalBursts = 3;
  s.wins = 1;
  s.clears = [true, true, false];
  s.book = [true, true, false, false, false, false, false, false];
  s.chef = 1;
  s.mods = [2, 1, 1, 0, 1, 0];
  s.stamps = ['hangzhou_chef_zhang'];
  s.claimed = [true, false, false, false];
  w.persistSave();
  w.refreshMenu();
});
await wait(250);
await shot('02-menu-progress');

await page.evaluate(() => window.__wxGame.openModal('chef'));
await wait(200);
await shot('03-chef-picker');
await page.evaluate(() => window.__wxGame.openModal('starter'));
await wait(200);
await shot('04-starter-picker');

await page.evaluate(() => window.__wxGame.openModal('shop'));
await wait(200);
await shot('05-shop');
await page.evaluate(() => {
  const w = window.__wxGame;
  const r = w.ui.hot.find(r => r.defer && r.w === 168);
  const before = w.save.coins;
  for (const type of ['pointerdown', 'pointercancel']) {
    document.querySelector('canvas').dispatchEvent(new PointerEvent(type, {
      pointerId: 11, clientX: (r.x + 30) * .52, clientY: (r.y + 30) * .52,
    }));
  }
  if (before !== w.save.coins) throw Error('系统取消触摸不得扣金币');
});
// 滚动 shop 看备菜台
await page.mouse.move(195, 640);
await page.mouse.down();
await page.mouse.move(195, 220, { steps: 8 });
await page.mouse.up();
await wait(200);
await shot('06-shop-bans');

await page.evaluate(() => window.__wxGame.openModal('book'));
await wait(200);
await shot('07-book-recipes');
await page.mouse.move(195, 640);
await page.mouse.down();
await page.mouse.move(195, 300, { steps: 6 });
await page.mouse.up();
await wait(200);
await shot('08-book-recipes-2');
await page.mouse.click(281, 105);
await wait(250);
await shot('09-book-city');
await page.mouse.move(195, 640);
await page.mouse.down();
await page.mouse.move(195, 250, { steps: 6 });
await page.mouse.up();
await wait(200);
await shot('10-book-city-2');

await page.evaluate(async () => {
  const w = window.__wxGame;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  let privacyCalled = 0;
  window.wx = {
    cloud: {
      init() {},
      async callFunction({ data }) {
        if (data.action === 'list') {
          return {
            result: {
              list: [
                { rank: 1, score: 88240, chef: 0, alias: 'A1B2C3', mine: false },
                { rank: 2, score: 65120, chef: 1, alias: 'D4E5F6', mine: true },
                { rank: 3, score: 52080, chef: 2, alias: '789ABC', mine: false },
              ],
              mine: { rank: 2, score: 65120, chef: 1, alias: 'D4E5F6', mine: true },
            },
          };
        }
        return { result: { ok: true } };
      },
    },
    getOpenDataContext: () => ({ canvas: document.createElement('canvas'), postMessage() {} }),
    requirePrivacyAuthorize: ({ fail }) => { privacyCalled++; fail(); },
    authorize: () => { throw Error('隐私授权失败后不应读取微信好友'); },
  };
  try {
    w.openModal('rank');
    await frame();
    await new Promise(r => setTimeout(r, 80));
    await frame();
    if (!w.ui.scrollStart?.world) throw Error('全服榜未正常渲染滚动列表');
    // 点击「微信好友」标签触发隐私授权检查
    const friendBtn = w.ui.hot.find(r => r.h === 70 && r.x > 350);
    if (!friendBtn) throw Error('未找到微信好友榜标签按钮');
    friendBtn.onTap();
    await frame();
    if (privacyCalled !== 1) throw Error('切到微信好友榜前必须请求隐私授权');
    if (w.modal !== 'rank') throw Error('拒绝授权后应允许退出好友榜');
    // 切回全服榜方便截图留证
    const globalBtn = w.ui.hot.find(r => r.h === 70 && r.x < 350);
    globalBtn?.onTap();
    await new Promise(r => setTimeout(r, 80));
    await frame();
  } finally {
    delete window.wx;
  }
});
await wait(150);
await shot('11-friends');
await page.evaluate(() => window.__wxGame.api.closeModal());
await page.evaluate(() => window.__wxGame.openModal('age'));
await wait(200);
await shot('12-age');
await page.evaluate(() => window.__wxGame.api.closeModal());
await wait(150);

// 开局
const startTap = await page.evaluate(() => {
  const hit = window.__wxGame.ui.hot.find(r => r.h === 112);
  return { x: (hit.x + hit.w / 2) * 390 / 750, y: (hit.y + hit.h / 2) * 390 / 750 };
});
await page.touchscreen.tap(startTap.x, startTap.y);
await page.waitForFunction(() => window.__wxGame.game, null, {timeout: 2200});
await wait(700);
await shot('13-hud-start');
// 对比落点与实际释放方向，拉回取消不能进入冷却。
await page.mouse.move(336, 781);
await page.mouse.down();
await page.mouse.move(232, 688);
await page.mouse.move(336, 781);
await page.mouse.up();
assert.equal(await page.evaluate(() => window.__wxGame.game.dashCd), 0);
await page.mouse.down();
await page.mouse.move(232, 688);
await wait(120);
await shot('13-dash-aim');
await page.mouse.up();
assert.ok(await page.evaluate(() => {
  const g = window.__wxGame.game;
  return g.dashCd > 0 && g.player.x < 0 && g.player.y < 0;
}), '拖向左上方松手，应向左上方冲刺');
// 等几秒让食客靠近、操作移动一下
await page.touchscreen.tap(195, 300);
await page.mouse.move(120, 650);
await page.mouse.down();
await page.mouse.move(200, 600, { steps: 6 });
await page.mouse.up();
await wait(2200);
await shot('14-hud-battle');

// 三选一
await page.evaluate(async () => {
  const w = window.__wxGame;
  w.forceChoices();
  await new Promise(resolve => requestAnimationFrame(resolve));
  if (!w.game.choices.length || w.hudState.choiceUnlockAt <= w.ui.now) throw Error('第一帧未锁住升级卡');
});
await wait(450);
await shot('15-choices');
await page.evaluate(() => {
  // 直接点第一张卡
});
await page.mouse.click(78, 470);
await wait(600);
const afterChoice = await page.evaluate(() => ({ choices: window.__wxGame.game?.choices?.length ?? -1, modal: window.__wxGame.modal }));
assert.equal(afterChoice.choices, 0);
console.log('AFTER-CHOICE:', JSON.stringify(afterChoice));
await shot('16-after-choice');

// 暂停
await page.evaluate(() => window.__wxGame.openPause());
await wait(250);
await shot('17-pause');
await page.evaluate(() => window.__wxGame.closePaused());
await wait(200);

// 续摊弹窗
await page.evaluate(() => {
  const w = window.__wxGame;
  w.game.revivesLeft = 1;
  w.game.enableRevivePrompt = true;
  w.game.pendingRevive = true;
  w.game.hp = 0;
});
await wait(300);
await shot('18-revive');
await page.mouse.click(195, 514);
await wait(900);
const afterRevive = await page.evaluate(() => {
  const w = window.__wxGame;
  return { paused: w.paused, time: w.game.time, modal: w.modal, pending: w.game?.pendingRevive, hp: w.game?.hp };
});
assert.equal(afterRevive.paused, false);
assert.equal(afterRevive.modal, null);
assert.equal(afterRevive.pending, false);
assert.ok(afterRevive.hp > 0);
await page.waitForFunction(t => window.__wxGame.game.time > t, afterRevive.time, { timeout: 2000 });
console.log('REVIVE:', JSON.stringify(afterRevive));

// 关底胜利：构造一套已成型阵容，直接收尾看慢镜烟花与小票
await page.evaluate(() => {
  const g = window.__wxGame.game;
  g.fed = 88;
  g.coins = 420;
  g.maxCombo = 46;
  g.perfectCount = 3;
  g.bursts = 4;
  g.level = 9;
  g.weapons = [6, 6, 4, 0, 0, 0, 0, 0];
  g.passives = [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  g.output = [9200, 7100, 3800, 0, 0, 0, 0, 0];
  if (g.totalDamage !== 20100) throw Error('结算样本的菜品输出合计应为 20100');
  g.time = 322;
  g.finish('夜市销冠');
});
await wait(600);
await shot('19-victory');
await page.waitForFunction(() => window.__wxGame.modal === 'receipt');
const gutter = await page.evaluate(() => {
  const { scrollViews, hot } = window.__wxGame.ui;
  const view = scrollViews.receipt;
  const details = hot.find(r => r.clip && r.h === 58);
  if (!details || view.contentH <= view.h) throw Error('请让结算样本包含明细且足够长，确保能测试滚动条');
  return view.x + view.w - 8 - (details.x + details.w);
});
assert.ok(gutter >= 6, '小票滚动条应在正文和输出明细的右边界之外');
await shot('20-receipt');
// 结算页滚动
await page.mouse.move(195, 430);
await page.mouse.down();
await page.mouse.move(195, 240, { steps: 8 });
await page.mouse.up();
await wait(250);
console.log('RECEIPT-SCROLL:', JSON.stringify(await page.evaluate(() => window.__wxGame.ui.scrollOff.receipt)));
await shot('21-receipt-2');
// 保存小票预览
await page.evaluate(() => window.__wxGame.api.openReceiptPreview());
await wait(400);
await shot('22-receipt-preview');

const state = await page.evaluate(() => {
  const w = window.__wxGame;
  return { modal: w.modal, coins: w.save.coins, fed: w.game?.fed, result: w.game?.result };
});
console.log('STATE:', JSON.stringify(state));



assert.equal(state.modal, 'receiptPreview');
assert.equal(state.result, '夜市销冠');
await page.reload();
await page.waitForFunction(() => window.__wxGame?.save);
assert.equal(await page.evaluate(() => window.__wxGame.save.coins), state.coins);
for (const home of [true, false]) {
  const banked = await page.evaluate(home => {
    const w = window.__wxGame;
    w.startRun();
    const before = w.save.coins;
    w.game.coins = 37;
    w.openPause();
    if (home) w.api.goHome(); else w.api.startRun();
    return w.save.coins - before;
  }, home);
  assert.equal(banked, 37);
}
await page.evaluate(() => window.__wxGame.goHome());
await page.setViewportSize({ width: 1280, height: 800 });
await page.emulateMedia({colorScheme:'dark'});
await wait(350);
await shot('23-desktop');
await page.keyboard.press('Enter');
await page.keyboard.down('d');
await wait(480);
await page.keyboard.up('d');
assert.ok(await page.evaluate(() => window.__wxGame.game.player.x > 0));
await page.keyboard.press('Escape');
assert.ok(await page.evaluate(() => window.__wxGame.paused));
await shot('24-desktop-pause');
assert.deepEqual(errors, []);
console.log('手机和桌面共',shots.length,'张截图，控制台无报错');
} finally {
  await browser?.close();
  server.kill();
}
