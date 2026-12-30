import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `export * from './assets/scripts/game'
      export { FxPool } from './assets/scripts/polish'
      export { makeCombatFx } from './web/combat-fx'
      export { isCharging, guestDrawPadding, drawShadows, makeBubbleCache, makeTextCache } from './web/battle-draw'`,
  },
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2020',
});
const {
  Game,
  restore,
  FxPool,
  makeCombatFx,
  isCharging,
  guestDrawPadding,
  drawShadows,
  makeBubbleCache,
  makeTextCache,
} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

function seedRandom() {
  let seed = 1230;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return () => seed;
}

// 只提高测试角色生命以保证完整采样。固定模拟步长，单独改变表现层收到的帧间隔。
function stress(weapons, frameMs) {
  const seed = seedRandom();
  const fx = new FxPool();
  const g = new Game(restore(null), undefined, undefined, (k, x, y, w) => fx.trigger(k, x, y, w), weapons[0], 2);
  g.time = g.clock = 235;
  g.level = 35;
  g.max = g.hp = 1e6;
  g.fever = 10;
  for (const w of weapons) {
    g.weapons[w] = 6;
    g.weaponBranch[w] = 1;
    g.passives[w] = 3;
  }
  for (let i = 0; i < 138; i++) {
    const e = g.spawn(i % 5);
    e.x = ((i % 13) - 6) * 52;
    e.y = Math.floor(i / 13) * 65 - 270;
  }
  const peaks = [0, 0, 0, 0, 0, 0, 0];
  const samples = [],
    trace = [];
  for (let i = 0; i < 2400; i++) {
    const start = performance.now();
    fx.sampleFrame(frameMs);
    g.tick(1 / 60, Math.cos(i * 0.031), Math.sin(i * 0.031));
    fx.update(1 / 60);
    samples.push(performance.now() - start);
    if (g.choices.length) g.choose(g.choices[0]);
    const counts = [
      g.guests.items.length,
      g.shots.items.length,
      g.loot.items.length,
      g.texts.items.length,
      g.shots.items.filter((q) => q.kind === 2).length,
      g.hazards.length,
      fx.list.length,
    ];
    counts.forEach((v, j) => (peaks[j] = Math.max(peaks[j], v)));
    assert.ok(fx.list.length <= fx.budget.limit, '降档后立即回收超额粒子');
    if (i % 30 === 0)
      trace.push([
        seed(),
        g.time,
        g.player.x,
        g.player.y,
        g.fed,
        g.hp,
        g.coins,
        g.xp,
        ...g.output,
        ...counts.slice(0, 6),
      ]);
  }
  assert.ok(g.time > 274 && g.fed > 800 && peaks[0] >= 125 && peaks[6] === 220, '压测提前结束或未达到预期密度');
  assert.ok(
    weapons[0] === 0 ? peaks[1] >= 120 && peaks[4] === 18 : peaks[5] >= 16,
    '必须实际覆盖齐射满锅和地面残留',
  );
  const limits = [160, 288, 160, 44, 18, 36, 220];
  const names = ['食客', '弹道', '掉落', '飘字', '火锅', '地面残留', '粒子'];
  peaks.forEach((v, j) => assert.ok(v <= limits[j], names[j] + '峰值 ' + v + ' 超预算，请检查回收与发射频率'));
  samples.sort((a, b) => a - b);
  const p95 = samples[2279],
    p99 = samples[2375];
  console.log(
    '后期',
    weapons.join('/'),
    '输入帧间隔',
    frameMs,
    '逻辑及粒子更新 P95/P99 毫秒',
    p95.toFixed(3),
    p99.toFixed(3),
    '峰值',
    peaks.join('/'),
  );
  // 为绘制留出时间，同时容许共享测试机的偶发调度抖动。
  assert.ok(p95 < 4 && p99 < 8, '后期逻辑超出 4/8 毫秒预算，请检查碰撞、连锁命中和粒子分配');
  return trace;
}

function checkReuse() {
  const fx = new FxPool();
  const fill = () => {
    for (let i = 0; i < 300; i++) fx.spawn(i, 1, 0, 0, 1, 6, '#fff');
  };
  fill();
  const slots = new Set(fx.list);
  assert.equal(slots.size, 220);
  fx.update(2);
  fill();
  assert.ok(
    fx.list.every((p) => slots.has(p)),
    '过期后应复用已有粒子',
  );
  fx.sampleFrame(800);
  fx.sampleFrame(50);
  assert.equal(fx.budget.scale, 1, '单次长间隔不能触发降档');
  for (let i = 0; i < 55; i++) fx.sampleFrame(34);
  assert.equal(fx.list.length, 72);
  for (let i = 0; i < 700; i++) fx.sampleFrame(1000 / 60);
  assert.equal(fx.budget.scale, 1, '稳定 60 帧后应恢复清晰度');
  fill();
  assert.equal(new Set(fx.list).size, 220);
  assert.ok(
    fx.list.every((p) => slots.has(p)),
    '恢复后不应再分配一批粒子',
  );
  fx.reset();
  assert.equal(fx.list.length, 0);
  for (let i = 0; i < 24; i++) fx.sampleFrame(320);
  assert.equal(fx.budget.limit, 72, '连续极慢帧也要触发保护');

  const g = new Game(restore(null));
  for (const kind of [4, 7, 2]) {
    const e = g.spawn(kind);
    e.wait = e.dash = 0.5;
    assert.ok(guestDrawPadding(e, isCharging(e)) >= (kind === 2 ? 155 : 460), '预警不能随屏外食客提前消失');
    e.leave = 1;
    assert.equal(isCharging(e), false);
  }
  const pooled = new Game(restore(null));
  pooled.addHazard('sauce', 0, 0, 42, 0.001, 0.2, 2);
  const sauce = pooled.hazards[0];
  pooled.fireBullet({ x: 500, y: 200 }, 0, 230, 14, 2, 11, 'boss');
  pooled.fireBullet({ x: 500, y: 200 }, 0, 205, 11, 0.001, 9, 'flash');
  pooled.fireBullet({ x: 500, y: 200 }, 0, 195, 12, 3, 15, 'boss');
  const [first, expired, last] = pooled.enemyBullets;
  pooled.tick(1 / 60, 0, 0);
  assert.deepEqual(pooled.enemyBullets, [first, last], '移除中间弹幕后不能改变命中顺序');
  pooled.fireBullet({ x: 100, y: 200 }, 0, 230, 14, 3.2, 17, 'boss');
  assert.equal(pooled.enemyBullets[2], expired);
  assert.deepEqual(expired, { x: 100, y: 200, vx: 230, vy: 0, r: 14, life: 3.2, dmg: 17, kind: 'boss' });
  pooled.addHazard('tea', 20, 30, 110, 3, 0);
  assert.equal(pooled.hazards[0], sauce);
  assert.equal(sauce.power, undefined, '残留回收后不可沿用上一轮的伤害倍率');
  assert.equal(sauce.tick, 0);
  const positions = [0, -1, 120, -120, -1921, 1920];
  const targets = positions.map((x) => g.guests.add(0, x, 0));
  g.grid.rebuild(targets);
  const found = [];
  g.grid.around(g.player, 2000, (e) => found.push(e.x));
  assert.deepEqual(found, [-1921, -1, -120, 0, 120, 1920], '按格遍历，格内保留插入顺序');
  targets[0].leave = 1;
  targets[1].life = 0;
  g.grid.rebuild(targets);
  g.grid.around(g.player, 10, () => assert.fail('旧格、离场和死亡目标不能残留'));
}

// 记录实际绘制指令，不用截图，不把模拟画布耗时当作真机帧率。
function checkDraws() {
  let paths = 0,
    fills = 0,
    images = 0,
    canvases = 0;
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(
    {
      beginPath() {
        paths++;
      },
      fill() {
        fills++;
      },
      drawImage() {
        images++;
      },
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      measureText: () => ({ width: 40 }),
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  const create = () => {
    canvases++;
    return { getContext: () => ctx };
  };
  globalThis.document = { createElement: create };
  const combat = makeCombatFx();
  const cache = makeTextCache(create);
  for (let i = 0; i < 500; i++) cache(String(i), '#fff', 'dmg');
  assert.equal(canvases, 181, '飘字画布应在 180 张以内循环复用，另有一张图集');
  const bubble = makeBubbleCache(create);
  for (let i = 0; i < 100; i++) bubble(ctx, '嗝~ 吃饱啦', false, false, i);
  assert.equal(canvases, 182, '气泡位置变化不能重新创建文字贴图');
  const g = new Game(restore(null));
  g.weapons[0] = g.weapons[2] = 6;
  for (let i = 0; i < 138; i++) g.guests.add(0, i, 0).r = 24;
  for (let i = 0; i < 90; i++) g.loot.add(0, i, 0);
  for (let i = 0; i < 18; i++) {
    const q = g.shots.add(2, i, 0);
    q.r = 140;
    q.age = 1;
  }
  for (let i = 0; i < 65; i++) g.shots.add(0, i, 0).age = 1;
  const far = g.shots.add(2, 3000, 0);
  far.sx = far.tx = 3000;
  far.r = 140;
  const view = [-375, -812, 375, 812];
  paths = fills = images = 0;
  drawShadows(ctx, g, true, ...view);
  drawShadows(ctx, g, false, ...view);
  assert.equal(fills, 2, '两种阴影只烘焙一次');
  assert.equal(images, 228, '保留每个食客和掉落的阴影');
  drawShadows(ctx, g, true, ...view);
  drawShadows(ctx, g, false, ...view);
  assert.equal(fills, 2, '第二帧不能重建阴影');
  combat.ground(ctx, g, ...view, true);
  const warm = canvases;
  paths = fills = images = 0;
  combat.ground(ctx, g, ...view, true);
  combat.air(ctx, g, [], ...view, true);
  assert.equal(images, 18 * 2 + 65, '慢帧时每口锅保留范围和汤底，每支烤串一次贴图，屏外抛投不绘制');
  assert.equal(canvases, warm, '相同范围不能重新创建火锅画布');
  assert.equal(paths, 0, '降档后不应逐锅或逐支烤串重建装饰路径');
  far.tx = 0;
  combat.air(ctx, g, [], ...view, true);
  assert.equal(images, 18 * 2 + 65 * 2 + 1, '锅在屏外但落点在屏内时必须保留落点预告');
}

const random = Math.random;
try {
  checkReuse();
  for (const weapons of [
    [0, 1, 2, 5],
    [3, 4, 6, 7],
  ]) {
    assert.deepEqual(stress(weapons, 16.67), stress(weapons, 34), '画质变化不应影响随机序列和战斗进程');
  }
  checkDraws();
} finally {
  Math.random = random;
  delete globalThis.document;
}
