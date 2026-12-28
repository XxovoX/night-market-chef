// 抖音小游戏同构包。固定时钟和构筑，跑真实战斗循环，留出可逐帧对比的画面。
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve('local', 'battle-fx');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const errors = [];
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 800 }, deviceScaleFactor: 2 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => {
      // 只统计实际绘入战斗画布的图块，避免只验证子弹生成就误判特效生效。
      window.tiles = new Set();
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args) {
        if (args.length === 9 && args[0].width === 1024 && args[0].height === 1024 && this.canvas.isConnected) {
          window.tiles.add(args[2] / 64 + args[1] / 256);
        }
        return draw.apply(this, args);
      };
      let seed = 1314,
        time = 500,
        pending = [];
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      window.requestAnimationFrame = (cb) => pending.push(cb);
      window.step = () => {
        time += 1000 / 60;
        const batch = pending;
        pending = [];
        batch.forEach((cb) => cb(time));
      };
    });
    await page.route('http://preview.local/**', (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({ path: resolve('dist-tt-preview', path.slice(1)) });
    });
    await page.goto('http://preview.local/index.html');
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.step();
    });
    await page.waitForTimeout(300);
    for (const [name, ids, level] of [
      ['pot', [2], 4],
      ['dual', [2], 6],
      ['blades', [0, 1, 3, 4], 6],
      ['beam', [5, 6, 7, 2], 6],
    ]) {
      const result = await page.evaluate(
        ({ ids, level, name }) => {
          const w = window.__wxGame;
          w.prefs.muted = true;
          w.prefs.starterIdx = ids[0];
          w.startRun();
          const g = w.game;
          g.weapons.fill(0);
          for (const i of ids) g.weapons[i] = level;
          if (name === 'dual') g.weaponBranch[2] = 1;
          g.shield = 20;
          g.loot.add(2, g.player.x - 190, g.player.y - 270);
          g.loot.add(3, g.player.x + 190, g.player.y - 270);
          window.tiles.clear();
          const seen = new Set(),
            times = [],
            frames = [];
          for (let f = 0; f < 125; f++) {
            if (f === 97) g.dash(1, 0);
            const t = performance.now();
            window.step();
            times.push(performance.now() - t);
            for (const q of g.shots.items) if (q.life > 0) seen.add(q.kind);
            if ([12, 26, 46, 102].includes(f))
              frames.push(document.querySelector('canvas').toDataURL('image/jpeg', 0.94).split(',')[1]);
          }
          return { tiles: [...window.tiles], frames, seen: [...seen], p95: times.sort((a, b) => a - b)[118], time: g.time };
        },
        { ids, name, level },
      );
      result.frames.forEach((s, i) =>
        writeFileSync(resolve(out, width + '-' + name + '-' + i + '.jpg'), Buffer.from(s, 'base64')),
      );
      console.log(width, name, result.seen, result.time, result.p95, result.tiles);
      for (const id of ids) if (id !== 1) assert.ok(result.seen.includes(id), '未触发主菜 ' + id);
      assert.ok(result.time > 1);
      assert.ok(result.seen.includes(8), '颠勺未触发');
      // 与 makeCombatFx 的图集对应，分别验证完整抛落、双汤、近身与远程组合。
      const expected = { pot: [0, 3, 8, 12], dual: [0, 1, 3, 8, 9, 12], blades: [7, 8, 11, 13], beam: [0, 5, 9, 10] };
      for (const tile of [2, 6, 14, 15, ...expected[name]])
        assert.ok(result.tiles.includes(tile), name + ' 未绘制图块 ' + tile);
      if (name === 'pot') assert.ok(!result.tiles.includes(1), '普通火锅不应出现白汤');
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
