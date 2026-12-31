import { prepareCity } from './perf-city.mjs';
// 重复相同的后期 40 秒，区分负载变化与时间漂移。--live 按实际时间绘制，其余按固定步长加速。
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

// 原档/流畅的动态场景预算来自同机初测（约 72/30 毫秒）并留调度余量。
// 另由 perf-canvas 按固定场景执行 25/20 毫秒硬上限。长测只比较同档的首尾。
const live = process.argv.includes('--live');
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import {Game,restore} from './assets/scripts/game'
      import {FxPool} from './assets/scripts/polish'
      import {initGfx,G,selectKitchen,prepareBattle,releaseBattle} from './wx/gfx'
      import {drawWorld,clearDrawCaches} from './wx/render'
      Object.assign(window,{Game,restore,FxPool,initGfx,G,selectKitchen,prepareBattle,releaseBattle,drawWorld,clearDrawCaches})
    `,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('http://local/**', (r) => {
    const path = new URL(r.request().url()).pathname;
    return path === '/'
      ? r.fulfill({ contentType: 'text/html', body: '<body></body>' })
      : r.fulfill({ path: resolve('assets/resources', '.' + path) });
  });
  await page.goto('http://local/');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const session = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    const refs = [];
    const create = document.createElement.bind(document);
    document.createElement = (tag, ...args) => {
      const el = create(tag, ...args);
      if (tag === 'canvas') refs.push(new WeakRef(el));
      return el;
    };
    window.pixels = () =>
      refs.reduce((sum, ref) => {
        const c = ref.deref();
        return sum + (c && !c.isConnected ? c.width * c.height : 0);
      }, 0);
    window.fx = new FxPool();
    window.screenCanvas = document.body.appendChild(document.createElement('canvas'));
    initGfx();
  });
  const ready = (compact) =>
    page.waitForFunction(
      (low) =>
        !!G.combat &&
        !!G.plazaBaked !== low &&
        G.cartPacks.length === 6 &&
        G.cartPacks.every((p) => p.flash) &&
        G.guestPacks.every((p) => p.flash?.width === Math.round(p.base.naturalWidth * (low ? 0.5 : 1))),
      compact,
      { timeout: 5000 },
    );
  await prepareCity(page);
  const heap = async () => {
    await session.send('HeapProfiler.collectGarbage');
    return (await session.send('Runtime.getHeapUsage')).usedSize;
  };
  const mib = (n) => +(n / 1048576).toFixed(2);
  const rows = [];
  const start = Date.now();
  for (let i = 0; i < 16; i++) {
    const compact = i % 2 === 1;
    await page.evaluate((low) => {
      fx.budget.configure(low, false);
      fx.reset();
      clearDrawCaches(low);
      fx.releaseTextures();
      prepareBattle(low);
    }, compact);
    await ready(compact);
    const row = await page.evaluate(async (live) => {
      let seed = 1230;
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const g = new Game(battleSave(), undefined, undefined, (...args) => fx.trigger(...args), 0, 2);
      g.time = g.clock = 235;
      g.level = 35;
      g.max = g.hp = 1e6;
      g.fever = 10;
      for (const w of [0, 1, 2, 5]) {
        g.weapons[w] = 6;
        g.weaponBranch[w] = 1;
        g.passives[w] = 3;
      }
      for (let j = 0; j < 138; j++) {
        const e = g.spawn(j % 5);
        e.x = ((j % 13) - 6) * 52;
        e.y = Math.floor(j / 13) * 65 - 270;
      }
      const c = screenCanvas;
      c.width = Math.round(585 * fx.budget.scale);
      c.height = Math.round((1623 * c.width) / 750);
      const ctx = c.getContext('2d');
      ctx.scale(c.width / 750, c.width / 750);
      const o = { ctx, game: g, now: 0, viewH: 1623, fx, wheelAngle: 1, joy: { active: false } };
      const samples = [];
      let peak = 0;
      const start = performance.now();
      const stride = live ? 6 : 30;
      // 命中停顿期间引擎时钟不走，按实际战斗时间补足样本。封顶防止结算或选卡卡住。
      for (let j = 0; j < 3000 && g.time < 275 - 1e-6; j++) {
        g.tick(1 / 60, Math.cos(j * 0.031), Math.sin(j * 0.031));
        fx.update(1 / 60);
        if (g.choices.length) g.choose(g.choices[0]);
        if ((j + 1) % stride) continue;
        const before = performance.now();
        o.now = ((j + 1) * 1000) / 60;
        drawWorld(o);
        ctx.getImageData(0, 0, 1, 1);
        if (j >= 120) samples.push(performance.now() - before);
        peak = Math.max(peak, pixels());
        const delay = start + o.now - performance.now();
        if (live && delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      }
      samples.sort((a, b) => a - b);
      return {
        seconds: g.time - 235,
        fed: g.fed,
        seed,
        peak,
        p95: +samples[Math.ceil(samples.length * 0.95) - 1].toFixed(2),
      };
    }, live);
    row.heap = await heap();
    await page.evaluate(() => {
      releaseBattle();
      clearDrawCaches(false);
      fx.releaseTextures();
    });
    const retained = await page.evaluate(() => pixels());
    console.log(
      i + 1,
      compact ? '流畅' : '原档',
      '绘制含同步 P95 毫秒',
      row.p95,
      '离屏峰值/释放后/回收后脚本堆 MiB',
      mib(row.peak * 4),
      mib(retained * 4),
      mib(row.heap),
    );
    assert.ok(row.seconds > 39.99 && row.fed > 800, '长测未完成后期 40 秒');
    assert.ok(row.peak * 4 < (compact ? 11 : 26) * 1048576, '离屏画布超出预算，请检查图集、变色和飘字');
    assert.ok(retained * 4 < 2.5 * 1048576, '释放后只应保留共用小纹理');
    assert.ok(row.p95 < (compact ? 45 : 95), '后期动态场景绘制超出预算');
    rows.push(row);
    assert.deepEqual([row.seed, row.fed], [rows[0].seed, rows[0].fed], '不同画质下战斗结果或随机序列不一致');
  }
  for (const low of [false, true]) {
    const group = rows.filter((_, i) => !!(i % 2) === low);
    for (const key of ['heap', 'p95', 'peak']) {
      const mean = (a) => a.reduce((s, x) => s + x[key], 0) / a.length;
      const first = mean(group.slice(0, 3)),
        last = mean(group.slice(-3));
      const slack = key === 'heap' ? 2 * 1048576 : key === 'peak' ? 65536 : Math.max(3, first * 0.35);
      console.log(low ? '流畅' : '原档', key, '前三局/末三局均值', first.toFixed(2), last.toFixed(2));
      assert.ok(last <= first + slack, key + ' 长测漂移超限，请检查跨局引用或重复绘制');
    }
  }
  assert.deepEqual(errors, []);
  const elapsed = (Date.now() - start) / 1000;
  console.log('累计模拟 640 秒，实际用时', elapsed, '秒');
  if (live) assert.ok(elapsed > 600);
} finally {
  await browser.close();
}
