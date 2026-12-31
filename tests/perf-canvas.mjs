import { prepareCity } from './perf-city.mjs';
// --hotpot 增加交错和同步落地。默认读回一像素等待绘制完成，--raf 单独测浏览器帧间隔。
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {HOTPOT_FLIGHT} from './assets/scripts/data/constants'
import {Game,restore} from './assets/scripts/game'
import {FxPool} from './assets/scripts/polish'
import {initGfx,G,selectKitchen,prepareBattle} from './wx/gfx'
import {drawWorld} from './wx/render'
Object.assign(window,{HOTPOT_FLIGHT,Game,restore,FxPool,initGfx,G,selectKitchen,prepareBattle,drawWorld})
`,
  },
  bundle: true,
  write: false,
});
// 精确堆读数只在单独的采样运行开启，避免把监控开销计入计时。
const memory = process.argv.includes('--memory');
const browser = await chromium.launch(memory ? { args: ['--enable-precise-memory-info'] } : {});
console.log('Chromium', browser.version());
try {
  const page = await browser.newPage();
  await page.route('http://local/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    return p === '/'
      ? r.fulfill({ contentType: 'text/html', body: '<body></body>' })
      : r.fulfill({ path: resolve('assets/resources', '.' + p) });
  });
  await page.goto('http://local/');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate((memory) => {
    if (memory) {
      const refs = [];
      const create = document.createElement.bind(document);
      document.createElement = (name, ...args) => {
        const el = create(name, ...args);
        if (name === 'canvas') refs.push(new WeakRef(el));
        return el;
      };
      const peak = (window.peak = { heap: 0, offscreen: 0, totalPixels: 0 });
      window.sampleMemory = () => {
        let pixels = 0,
          offscreen = 0;
        for (const ref of refs) {
          const c = ref.deref();
          if (!c) continue;
          const n = c.width * c.height;
          pixels += n;
          if (!c.isConnected) offscreen += n;
        }
        peak.heap = Math.max(peak.heap, performance.memory.usedJSHeapSize);
        peak.offscreen = Math.max(peak.offscreen, offscreen * 4);
        peak.totalPixels = Math.max(peak.totalPixels, pixels * 4);
      };
    }
    window.reads = 0;
    const proto = CanvasRenderingContext2D.prototype;
    const read = proto.getImageData;
    proto.getImageData = function (...args) {
      if (!this.canvas.isConnected) window.reads++;
      return read.apply(this, args);
    };
    initGfx(3);
    if (!G.cartPacks[0] || !G.cartPacks[3] || G.cartPacks[2] || G.combat)
      throw new Error('首屏只需默认和选中摊车，战斗图集应分帧准备');
  }, memory);
  await page.waitForFunction(
    () =>
      G.plazaBaked &&
      G.combat &&
      G.guestPacks.every((p) => p.flash) &&
      G.cartPacks.length === 6 &&
      G.cartPacks.every((p) => p.flash) &&
      G.dishSprites[1]?.naturalWidth,
  );
  assert.equal(await page.evaluate(() => window.reads), 16, '每张食客和摊车原图只能读回一次');
  assert.ok(
    await page.evaluate(() => G.guestPacks.every((p, i) => i === 8 || (p.fire && p.slow && p.fed))),
    '分帧预加载后缺少食客变色贴图',
  );
  await prepareCity(page);
  const results = [];
  // 定位模式只做逐层对照。默认验收场景仍严格核对实体、粒子、像素与调用预算。
  const profile = process.argv.includes('--layers');
  const raf = process.argv.includes('--raf');
  const cases = process.argv.includes('--impacts') ? ['impacts'] : process.argv.includes('--hotpot') ? ['full', 'volley', 'landing'] : profile
    ? ['full', 'noText', 'noSoup', 'noGuests', 'noSkewers', 'moving', 'changing', 'full']
    : process.argv.includes('--original') ? ['full'] : ['full', 'compact'];
  for (const scenario of cases) {
    const ms = scenario === 'compact' ? 34 : 16.67;
    if (ms > 23) {
      await page.evaluate(() => prepareBattle(true));
      await page.waitForFunction(() => !G.plazaBaked && G.guestPacks.every((p) => p.flash?.width === Math.round(p.base.naturalWidth / 2)));
    }
    const result = await page.evaluate(async ({ms, scenario, raf}) => {
      let seed = 21;
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const g = new Game(battleSave()),
        fx = new FxPool();
      g.save.market.gifts = 3; // 带荷花车灯执行同一套满屏预算
      g.time = g.clock = 238;
      g.weapons = [6, 6, 6, 0, 0, 6, 0, 0];
      for (let i = 0; i < 138; i++) {
        const e = g.spawn(i % 5);
        e.x = e.sx = ((i % 13) - 6) * 52;
        e.y = Math.floor(i / 13) * 65 - 270;
        e.hp *= 0.8;
        e.wait = 0;
      }
      for (let i = 0; i < 90; i++) g.loot.add(i % 2, ((i % 10) - 5) * 61, Math.floor(i / 10) * 65 - 255);
      for (let i = 0; i < 18; i++) {
        const q = g.shots.add(2, ((i % 6) - 3) * 105, Math.floor(i / 6) * 152 - 126);
        q.r = 140;
        q.age = 1;
      }
      for (let i = 0; i < 65; i++) {
        const q = g.shots.add(0, ((i % 10) - 5) * 63, Math.floor(i / 10) * 78 - 245);
        q.angle = i * 0.25;
        q.r = 20;
        q.age = 1;
      }
      for (let i = 0; i < 32; i++) g.popup(g.guests.items[i], String(i * 3), '#fff', -3);
      for (let i = 0; i < 240; i++) fx.sampleFrame(ms);
      for (let i = 0; i < 90; i++) fx.trigger('hit', (i % 11) * 48 - 255, Math.floor(i / 11) * 68 - 231, 3);
      const c = document.createElement('canvas');
      const scale = fx.budget.scale;
      c.width = Math.round(585 * scale);
      c.height = Math.round((1623 * c.width) / 750);
      document.body.append(c);
      const ctx = c.getContext('2d');
      ctx.scale(c.width / 750, c.width / 750);
      const o = { ctx, game: g, now: 0, viewH: 1623, fx, wheelAngle: 1, joy: { active: false } };
      if (scenario === 'noText') g.texts.items.length = 0;
      if (scenario === 'noGuests') g.guests.items.length = 0;
      if (scenario === 'noSoup' || scenario === 'noSkewers')
        g.shots.items = g.shots.items.filter(q => q.kind !== (scenario === 'noSoup' ? 2 : 0));
      const counts = [
        g.guests.items.length,
        g.loot.items.length,
        g.shots.items.filter((q) => q.kind === 2).length,
        g.shots.items.filter((q) => q.kind === 0).length,
        g.texts.items.length,
      ];
      window.peak && Object.assign(window.peak, { heap: 0, offscreen: 0, totalPixels: 0 });
      const volley = scenario === 'volley', landing = scenario === 'landing';
      const phases = {};
      const submit = [],
        flush = [];
      const total = volley ? 300 : 120;
      let previousFrame = 0;
      for (let i = -35; i < total; i++) {
        const frame = raf ? await new Promise(requestAnimationFrame) : 0;
        let phase = 'steady';
        o.now += 16;
        g.spin += 0.05;
        if (volley || landing || scenario === 'moving' || scenario === 'changing') {
          for (const q of g.shots.items) {
            q.age += 1 / 60;
            q.angle += 0.025;
          }
          for (const e of g.guests.items) {
            e.age += 1 / 60;
            e.x = e.sx + 6 * Math.sin(e.age * 4 + e.id);
          }
          if (scenario === 'changing') {
            for (let j = 0; j < g.texts.items.length; j++)
              g.texts.items[j].label = String(1000 + (i + 35) * 32 + j);
          }
        }
        if (volley || landing) {
          // 两批九宫格交错，五秒循环。额外用同步落锅连续覆盖溅射的每一帧。
          g.player.x = 42 * Math.sin(i / 29);
          for (let j = 0; j < 18; j++) {
            const q = g.shots.items[j];
            const age = landing
              ? HOTPOT_FLIGHT + ((i + 40) % 20) * 0.016
              : ((i + 300 + (j < 9 ? 0 : 150)) % 300) / 60;
            q.age = age;
            q.life = 5 - age;
            q.mark = (j % 9) % 2;
            q.sx = j < 9 ? -92 : 92;
            q.sy = 0;
            q.tx = q.sx + ((j % 3) - 1) * 155;
            q.ty = (Math.floor((j % 9) / 3) - 1) * 155;
            const u = Math.min(1, age / HOTPOT_FLIGHT);
            q.x = q.sx + (q.tx - q.sx) * u;
            q.y = q.sy + (q.ty - q.sy) * u;
            if (age < HOTPOT_FLIGHT) phase = 'flight';
            else if (age < HOTPOT_FLIGHT + 0.32) phase = 'splash';
            else if (q.life < 0.42) phase = 'fade';
          }
        }
        if (scenario === 'impacts') {
          // 在原有满屏实体上额外循环触发八菜命中、重击、连喂和进化。
          g.clock += 1 / 60;
          g.combo = 100;
          g.comboFlash = Math.max(0, 0.42 - (i + 35) % 60 / 60);
          g.evolutionTime = Math.max(0, 0.74 - (i + 35) % 120 / 60);
          g.evolutionDish = 5;
          for (let j = 0; j < 32; j++) {
            const e = g.guests.items[j];
            e.impactDish = j % 8;
            e.impactHeavy = j % 3 === 0;
            e.impactHold = e.impactHeavy ? 0.04 : 0.019;
            e.impactX = e.x;
            e.impactY = e.y;
            e.impact = 0.18 - ((i + j + 35) % 10) / 60;
            e.flash = e.impact - 0.12;
          }
        }
        const a = performance.now();
        drawWorld(o);
        const b = performance.now();
        if (!raf) ctx.getImageData(0, 0, 1, 1);
        const end = performance.now();
        window.sampleMemory?.();
        if (i >= 0) {
          submit.push(b - a);
          flush.push(raf ? frame - previousFrame : end - a);
          if (volley && !raf) (phases[phase] ??= []).push(end - a);
        }
        previousFrame = frame;
      }
      let previous,
        switches = 0;
      let paths = 0,
        images = 0,
        ops = 0,
        paints = 0,
        area = 0;
      for (const name of [
        'save',
        'restore',
        'transform',
        'setTransform',
        'getTransform',
        'quadraticCurveTo',
        'strokeText',
        'strokeRect',
        'clearRect',
        'rotate',
        'scale',
        'translate',
        'beginPath',
        'stroke',
        'fill',
        'fillRect',
        'arc',
        'ellipse',
        'lineTo',
        'moveTo',
        'bezierCurveTo',
        'drawImage',
        'fillText',
        'closePath',
        'roundRect',
      ]) {
        const old = ctx[name].bind(ctx);
        ctx[name] = (...args) => {
          ops++;
          if (
            [
              'drawImage',
              'fill',
              'stroke',
              'fillRect',
              'strokeRect',
              'fillText',
              'strokeText',
              'clearRect',
            ].includes(name)
          )
            paints++;
          if (name === 'drawImage') {
            images++;
            const [src] = args;
            area += args.length === 3 ? src.width * src.height : args.at(-1) * args.at(-2);
            if (previous !== args[0]) switches++;
            previous = args[0];
          }
          if (name === 'beginPath') paths++;
          return old(...args);
        };
      }
      drawWorld(o);
      const matrix = CanvasRenderingContext2D.prototype.getTransform.call(ctx);
      if (
        matrix.b ||
        matrix.c ||
        matrix.e ||
        matrix.f ||
        Math.abs(matrix.a - c.width / 750) > 1e-6 ||
        matrix.a !== matrix.d ||
        ctx.globalAlpha !== 1
      )
        throw Error('战斗绘制后必须恢复缩放、相机与透明度');
      const { width, height } = c;
      c.remove();
      // 场景各用一套粒子和主画布，切档前主动释放，避免上一档被当成离屏缓存。
      fx.releaseTextures();
      c.width = c.height = 1;
      // 保留按时间排列的原始样本，合并多轮时再一起排序。
      const stats = (values) => {
        const a = values.slice();
        a.sort((x, y) => x - y);
        return [0.5, 0.95, 0.99].map((p) => +a[Math.ceil(p * a.length) - 1].toFixed(2));
      };
      return {
        scenario, ms,
        width, height,
        counts,
        paints,
        area: Math.round(area),
        peakBytes: window.peak,
        ...(raf ? {
          fps: +(1000 * flush.length / flush.reduce((sum, n) => sum + n, 0)).toFixed(2),
          longIntervals: flush.filter((n) => n > 25).length,
        } : {
          overBudget: flush.filter((n) => n > 1000 / 60).length,
          phases: Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, stats(v)])),
        }),
        stalled: flush.filter((ms) => ms > 33).length,
        frames: flush.length,
        switches,
        ops,
        paths,
        images,
        submit: stats(submit),
        samples: flush,
        [raf ? 'intervals' : 'flush']: stats(flush),
        particles: fx.list.length,
      };
    }, {ms, scenario, raf});
    const { samples, ...summary } = result;
    console.log(JSON.stringify(summary));
    if (process.argv.includes('--samples')) console.log(JSON.stringify(samples.map((n) => +n.toFixed(6))));
    if (['full', 'compact', 'volley', 'landing', 'impacts'].includes(scenario)) results.push(result);
  }
  for (const result of results) {
    const slow = result.ms > 23;
    assert.deepEqual(result.counts, [138, 90, 18, 65, 32], '满屏场景的食客、掉落、火锅、烤串或飘字数量变了');
    assert.deepEqual(
      [result.width, result.height, result.particles],
      slow ? [410, 887, 72] : [585, 1266, 220],
      '不得通过降低画布分辨率或减少粒子来满足预算',
    );
    if (result.scenario === 'impacts') {
      assert.ok(result.images >= 880 && result.ops <= 2100, '八菜同屏请检查特效缺失或重复绘制');
      continue;
    }
    if (result.scenario === 'volley' || result.scenario === 'landing') {
      assert.ok(result.images >= 845 && result.ops <= 2100, '落锅时请复核实体、特效与绘制次数');
      if (memory) assert.ok(result.peakBytes.offscreen < 26 * 1048576, '火锅离屏缓存超过预算');
      continue;
    }
    assert.ok(result.ops <= (slow ? 1600 : 1900), '满屏绘制调用超出预算，请检查食客变换、阴影与火星路径');
    assert.ok(result.area < (slow ? 6400000 : 6500000), '贴图目标矩形总面积回升，请检查透明留边');
    assert.ok(result.images >= (slow ? 689 : 845), '满屏贴图减少，请检查是否漏画或提前降档');
    assert.ok(result.switches <= 260, '贴图切换过多，请检查食客、掉落和粒子图集');
    if (memory) {
      assert.ok(result.peakBytes.offscreen < (slow ? 11 : 26) * 1048576, '离屏画布超过长测预算');
      continue;
    }
    if (raf) continue;
    assert.ok(result.flush[1] < (slow ? 20 : 25), '画布复测超时，请在空闲机器上复测并排查重复绘制');
  }
} finally {
  await browser.close();
}
