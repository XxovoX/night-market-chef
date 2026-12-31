// 本地画布压力复测。仅读回一个像素等待绘制完成，不生成截图。
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Game,restore} from './assets/scripts/game'
import {FxPool} from './assets/scripts/polish'
import {initGfx,G,prepareBattle} from './wx/gfx'
import {drawWorld} from './wx/render'
Object.assign(window,{Game,restore,FxPool,initGfx,G,prepareBattle,drawWorld})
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
  const results = [];
  // 定位模式只做逐层对照。默认验收场景仍严格核对实体、粒子、像素与调用预算。
  const profile = process.argv.includes('--layers');
  const cases = profile
    ? ['full', 'noText', 'noSoup', 'noGuests', 'noSkewers', 'moving', 'changing', 'full']
    : process.argv.includes('--original') ? ['full'] : ['full', 'compact'];
  for (const scenario of cases) {
    const ms = scenario === 'compact' ? 34 : 16.67;
    if (ms > 23) {
      await page.evaluate(() => prepareBattle(true));
      await page.waitForFunction(() => !G.plazaBaked && G.guestPacks.every((p) => p.flash?.width === 72));
    }
    const result = await page.evaluate(({ms, scenario}) => {
      let seed = 21;
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const g = new Game(restore(null)),
        fx = new FxPool();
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
      const submit = [],
        flush = [];
      for (let i = 0; i < 155; i++) {
        o.now += 16;
        g.spin += 0.05;
        if (scenario === 'moving' || scenario === 'changing') {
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
              g.texts.items[j].label = String(1000 + i * 32 + j);
          }
        }
        const a = performance.now();
        drawWorld(o);
        const b = performance.now();
        ctx.getImageData(0, 0, 1, 1);
        const end = performance.now();
        window.sampleMemory?.();
        if (i >= 35) {
          submit.push(b - a);
          flush.push(end - a);
        }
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
        return [a[59], a[113], a[118]].map((x) => +x.toFixed(2));
      };
      return {
        scenario, ms,
        width, height,
        counts,
        paints,
        area: Math.round(area),
        peakBytes: window.peak,
        stalled: flush.filter((ms) => ms > 33).length,
        frames: flush.length,
        switches,
        ops,
        paths,
        images,
        submit: stats(submit),
        samples: flush,
        flush: stats(flush),
        particles: fx.list.length,
      };
    }, {ms, scenario});
    const { samples, ...summary } = result;
    console.log(JSON.stringify(summary));
    if (process.argv.includes('--samples')) console.log(JSON.stringify(samples.map((n) => +n.toFixed(6))));
    if (['full', 'compact'].includes(scenario)) results.push(result);
  }
  for (const result of results) {
    const slow = result.ms > 23;
    assert.deepEqual(result.counts, [138, 90, 18, 65, 32], '满屏场景的食客、掉落、火锅、烤串或飘字数量变了');
    assert.deepEqual(
      [result.width, result.height, result.particles],
      slow ? [410, 887, 72] : [585, 1266, 220],
      '不得通过降低画布分辨率或减少粒子来满足预算',
    );
    assert.ok(result.ops <= (slow ? 1600 : 1900), '满屏绘制调用超出预算，请检查食客变换、阴影与火星路径');
    assert.ok(result.area < (slow ? 6400000 : 6500000), '贴图目标矩形总面积回升，请检查透明留边');
    assert.ok(result.images >= (slow ? 689 : 845), '满屏贴图减少，请检查是否漏画或提前降档');
    assert.ok(result.switches <= 260, '贴图切换过多，请检查食客、掉落和粒子图集');
    if (memory) {
      assert.ok(result.peakBytes.offscreen < (slow ? 11 : 26) * 1048576, '离屏画布超过长测预算');
      continue;
    }
    assert.ok(result.flush[1] < (slow ? 20 : 25), '画布复测超时，请在空闲机器上复测并排查重复绘制');
  }
} finally {
  await browser.close();
}
