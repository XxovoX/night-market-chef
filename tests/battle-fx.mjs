// 抖音小游戏同构包。固定时钟和构筑，跑真实战斗循环，留出可逐帧对比的画面。
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve('local', 'battle-fx');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  // 用真实图集逐格检查两档透明边。只在测试里读像素，游戏本身不新增读回。
  const atlasTest = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `import {makeCombatFx, combatRects} from './web/combat-fx';
      import {makeBattleAssets, webSurface} from './web/battle-assets';
      Object.assign(window, {makeCombatFx, combatRects,makeBattleAssets, webSurface});`,
    },
    bundle: true,
    write: false,
  });
  const check = await browser.newPage();
  await check.addScriptTag({ content: atlasTest.outputFiles[0].text });
  await check.evaluate(() => {
    for (const factor of [1, 0.5]) {
      let atlas;
      makeCombatFx((width, height) => {
        atlas = document.createElement('canvas');
        atlas.width = width;
        atlas.height = height;
        return atlas;
      }, factor === 0.5);
      const { width, height } = atlas;
      const pixels = atlas.getContext('2d').getImageData(0, 0, width, height).data;
      const cell = 256 * factor;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!pixels[4 * (y * width + x) + 3]) continue;
          const id = Math.floor(y / cell) * 4 + Math.floor(x / cell);
          const dx = x % cell,
            dy = y % (id === 11 ? cell / 2 : cell);
          const [l, t, w, h] = combatRects[id];
          if (
            dx <= l * factor ||
            dy <= t * factor ||
            dx >= (l + w) * factor - 1 ||
            dy >= (t + h) * factor - 1
          )
            throw Error('特效图块 ' + id + ' 的取样边界需要扩大，位置 ' + [x, y] + '，比例 ' + factor);
        }
      }
    }
  });
  // 镜头跨过缓存边界、来回和斜向移动，再改变屏幕比例，与同尺寸的整图采样逐像素比较。
  await check.evaluate(async (data) => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + data;
    await image.decode();
    const battle = makeBattleAssets(webSurface, (src, ready) => {
      if (src.endsWith('plaza_map.jpg')) ready(image);
      return image;
    }, ['cart'], 0, false);
    const width = 585;
    for (const height of [1266, 779, 1266]) {
      const actual = webSurface(width, height).getContext('2d', { willReadFrequently: true });
      const expected = webSurface(width, height).getContext('2d', { willReadFrequently: true });
      for (const [x, y] of [[0, 0], [-700, -300], [-750, -360], [-1412, -484], [-600, -121], [0, 0]]) {
        actual.setTransform(0.78, 0, 0, 0.78, x + 998.4, y + 631.8);
        if (!battle.plazaBaked(actual, 1280, 810)) throw Error('常见竖屏应使用地图缓存');
        expected.drawImage(image, x, y, 1997, 1264);
        expected.fillStyle = 'rgba(14, 10, 22, 0.24)';
        expected.fillRect(x, y, 1997, 1264);
        const pixels = actual.getImageData(0, 0, width, height).data;
        const ref = expected.getImageData(0, 0, width, height).data;
        // 不同裁切原点的双线性插值存在少量舍入差异，逐点限制峰值并核对整屏误差。
        let total = 0;
        for (let i = 0; i < ref.length; i++) {
          const delta = Math.abs(pixels[i] - ref[i]);
          if (delta > 3 || (i % 4 === 3 && delta)) throw Error('地图滚动出现接缝或残留 ' + [x, y, i]);
          total += delta;
        }
        if (total / ref.length > 0.001) throw Error('地图缓存与整图采样不一致 ' + [x, y]);
      }
    }
    battle.release();
  }, readFileSync('assets/resources/sprites/plaza_map.jpg').toString('base64'));
  await check.close();
  const errors = [];
  for (const width of [390, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 800 },
      deviceScaleFactor: 2,
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => {
      // 只统计实际绘入战斗画布的图块，避免只验证子弹生成就误判特效生效。
      window.tiles = new Set();
      window.painted = new Set();
      window.carts = new Set();
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args) {
        if (
          args.length === 9 &&
          args[0].width === 1024 &&
          args[0].height === 1024 &&
          this.canvas.isConnected
        ) {
          window.tiles.add(Math.floor(args[2] / 256) * 4 + Math.floor(args[1] / 256));
        }
        if (this.canvas.isConnected && args[0].src?.endsWith('/combat.png'))
          window.painted.add(args[2] / 192 * 4 + args[1] / 192);
        if (this.canvas.isConnected && args[0].src?.includes('/sprites/cart'))
          window.carts.add(args[0].src.split('/').pop());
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
      window.step();
    });
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/combat.png')));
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
          return {
            tiles: [...window.tiles],
            frames,
            seen: [...seen],
            p95: times.sort((a, b) => a - b)[118],
            time: g.time,
          };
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
      const expected = {
        pot: [0, 3, 8, 12],
        dual: [0, 1, 3, 8, 9, 12],
        blades: [7, 8, 11, 13],
        beam: [0, 5, 9, 10],
      };
      for (const tile of [2, 6, 14, 15, ...expected[name]])
        assert.ok(result.tiles.includes(tile), name + ' 未绘制图块 ' + tile);
      if (name === 'pot') assert.ok(!result.tiles.includes(1), '普通火锅不应出现白汤');
    }
    // 验证贴图确实进入游戏画布，进化从真实选卡入口触发。
    for (let id = 0; id < 8; id++) {
      const result = await page.evaluate((id) => {
        const w = window.__wxGame;
        w.save.chefs.fill(true);
        w.save.chef = id % 6;
        w.persistSave();
        w.startRun();
        const g = w.game;
        g.weapons[id] = 5;
        g.choices = [16 + id];
        g.choose(16 + id);
        window.painted.clear();
        window.carts.clear();
        g.dash(1, 0);
        for (let f = 0; f < 9; f++) window.step();
        return { painted: [...window.painted], carts: [...window.carts], chef: g.characterId };
      }, id);
      const chef = id % 6;
      assert.equal(result.chef, chef);
      assert.ok(result.carts.includes('cart' + (chef ? '_' + chef : '') + '.png'));
      for (const tile of [id, 14, id === 1 || id === 5 ? 9 : 8, [0, 2, 5, 4, 7, 14][chef]])
        assert.ok(result.painted.includes(tile), '缺少主菜或颠勺效果 ' + tile);
      if (id === 5) await page.screenshot({ path: resolve(out, width + '-evolution.png') });
    }
    const focus = await page.evaluate(() => {
      const w = window.__wxGame;
      w.startRun();
      const g = w.game;
      const boss = g.spawn(7);
      boss.x = 80;
      boss.y = -194;
      boss.age = 1.2;
      boss.fragile = 2;
      g.bossPhase = 2;
      g.cameraShot = { mode: 'burst', x: -60, y: 118, r: 111, remaining: 0.42, delay: 0.8, index: 1 };
      window.painted.clear();
      window.step();
      return [...window.painted];
    });
    assert.ok(focus.includes(12) && focus.includes(13), '首领预警与易伤闪光应同时可见');
    await page.screenshot({ path: resolve(out, width + '-boss.png') });
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
