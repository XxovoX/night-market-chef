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
import {initGfx,G} from './wx/gfx'
import {drawWorld} from './wx/render'
Object.assign(window,{Game,restore,FxPool,initGfx,G,drawWorld})
`,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch();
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
  await page.evaluate(() => initGfx());
  await page.waitForFunction(() => G.guestPacks[0].fed && G.plazaMap.naturalWidth);
  for (const ms of [16.67, 34]) {
    const result = await page.evaluate((ms) => {
      let seed = 21;
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const g = new Game(restore(null)),
        fx = new FxPool();
      g.time = g.clock = 238;
      g.weapons = [6, 6, 6, 0, 0, 6, 0, 0];
      for (let i = 0; i < 138; i++) {
        const e = g.spawn(i % 5);
        e.x = ((i % 13) - 6) * 52;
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
      const submit = [],
        flush = [];
      for (let i = 0; i < 155; i++) {
        o.now += 16;
        g.spin += 0.05;
        const a = performance.now();
        drawWorld(o);
        const b = performance.now();
        ctx.getImageData(0, 0, 1, 1);
        const end = performance.now();
        if (i >= 35) {
          submit.push(b - a);
          flush.push(end - a);
        }
      }
      let paths = 0,
        images = 0,
        ops = 0;
      for (const name of [
        'save',
        'restore',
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
          if (name === 'drawImage') images++;
          if (name === 'beginPath') paths++;
          old(...args);
        };
      }
      drawWorld(o);
      c.remove();
      const stats = (a) => {
        a.sort((x, y) => x - y);
        return [a[59], a[113]].map((x) => +x.toFixed(2));
      };
      return {
        ms,
        width: c.width,
        ops,
        paths,
        images,
        submit: stats(submit),
        flush: stats(flush),
        particles: fx.list.length,
      };
    }, ms);
    console.log(result);
    assert.ok(result.ops < (ms > 23 ? 3100 : 4500), '满屏绘制调用超出预算');
    assert.ok(result.flush[1] < (ms > 23 ? 33.33 : 50), '画布复测超时，请在空闲机器上复测并排查重复绘制');
  }
} finally {
  await browser.close();
}
