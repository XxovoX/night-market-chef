import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `export * from './assets/scripts/game'
      export { lowEndDevice } from './web/frame-budget'
      export { requestImage } from './web/battle-assets'
      export { FxPool, SoundEngine } from './assets/scripts/polish'
      export { makeCombatFx } from './web/combat-fx'
      export { applyPose, worldTransform, isCharging, guestDrawPadding, drawShadows, makeBubbleCache, makeTextCache } from './web/battle-draw'`,
  },
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2020',
});
const {
  Game,
  restore,
  lowEndDevice,
  requestImage,
  SoundEngine,
  FxPool,
  makeCombatFx,
  applyPose,
  worldTransform,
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
function stress(cityId, weapons, frameMs, smooth = false) {
  const seed = seedRandom();
  const fx = new FxPool();
  fx.budget.configure(smooth, false);
  const g = new Game(
    restore(cityId === 'wuhan' ? JSON.stringify({ wins: 1, cityId }) : null),
    undefined,
    undefined,
    (k, x, y, w) => fx.trigger(k, x, y, w),
    weapons[0],
    2,
  );
  assert.equal(g.cityId, cityId, '后期压测需实际进入指定城市');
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
  assert.ok(
    g.time > 274 && g.fed > 800 && peaks[0] >= 125 && peaks[6] === (smooth ? 72 : 220),
    '压测提前结束或未达到预期密度',
  );
  assert.ok(
    weapons[0] === 0 ? peaks[1] >= 120 && peaks[4] === 18 : peaks[5] >= 16,
    '必须实际覆盖齐射满锅和地面残留',
  );
  const limits = [160, 288, 160, 44, 18, 36, 220];
  const names = ['食客', '弹道', '掉落', '飘字', '火锅', '地面残留', '粒子'];
  peaks.forEach((v, j) =>
    assert.ok(v <= limits[j], names[j] + '峰值 ' + v + ' 超预算，请检查回收与发射频率'),
  );
  samples.sort((a, b) => a - b);
  const p95 = samples[2279],
    p99 = samples[2375];
  console.log(
    g.cityId === 'wuhan' ? '武汉后期' : '杭州后期',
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
function checkTransforms() {
  const calls = [];
  const ctx = {
    translate: (...args) => calls.push(args),
    rotate: (...args) => calls.push(args),
    scale: (...args) => calls.push(args),
    setTransform: (...args) => calls.push(args),
  };
  assert.equal(worldTransform(ctx), undefined);
  applyPose(ctx, 10, 20, 1, -1, 2);
  assert.deepEqual(calls.splice(0), [[10, 20], [1], [-1, 2]]);
  ctx.getTransform = () => {
    throw Error('宿主未实现');
  };
  assert.equal(worldTransform(ctx), undefined);
  const matrix = { a: 2, b: 0, c: 0, d: 3, e: 11, f: 7 };
  ctx.getTransform = () => matrix;
  applyPose(ctx, 10, 20, 1, -1, 2, worldTransform(ctx));
  const c = Math.cos(1),
    s = Math.sin(1);
  assert.deepEqual(calls, [[-2 * c, -3 * s, -4 * s, 6 * c, 31, 67]], '镜像和非均匀缩放须保留相机偏移');
  matrix.c = 1;
  assert.equal(worldTransform(ctx), undefined, '倾斜父画布应沿用相对变换');
}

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
  assert.equal(canvases, 2, '500 个数字应共享一张字图集，另有一张战斗图集');
  const first = cache('498', '#fff', 'dmg');
  const second = cache('499', '#fff', 'dmg');
  assert.equal(first.canvas, second.canvas);
  assert.notDeepEqual([first.x, first.y], [second.x, second.y]);
  const bubble = makeBubbleCache(create);
  for (let i = 0; i < 100; i++) bubble(ctx, '嗝~ 吃饱啦', false, false, i);
  assert.equal(canvases, 3, '气泡位置变化不能重新创建文字贴图');
  cache.clear(true);
  bubble.clear(true);
  const start = canvases;
  for (let i = 0; i < 500; i++) {
    cache(String(i), '#fff', 'dmg');
    bubble(ctx, String(i), false, false, i);
  }
  assert.equal(canvases - start, 1 + 16, '流畅档只保留一张字图集和 16 张气泡');
  const fx = new FxPool();
  for (let i = 0; i < 500; i++) fx.getTex('dot', String(i));
  assert.equal(fx.texCache.size, 64);
  const textures = [...fx.texCache.values()];
  fx.releaseTextures();
  assert.ok(!fx.texCache.size && textures.every((c) => c.width === 1 && c.height === 1));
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
  // 同批双汤各烘一次，所有落点仍单独贴回。下一帧角度变化必须更新。
  const volley = new Game(restore(null));
  volley.weapons[2] = 6;
  for (let i = 0; i < 9; i++) {
    const q = volley.shots.add(2, 3000, 0);
    q.sx = q.x;
    q.tx = (i % 3 - 1) * 155;
    q.ty = (Math.floor(i / 3) - 1) * 155;
    q.r = 140;
    q.mark = i % 2;
  }
  ctx.getTransform = () => ({ a: 0.78, b: 0, c: 0, d: 0.78, e: 292, f: 633 });
  for (let i = 0; i < 3; i++) {
    for (const q of volley.shots.items) q.age = i * 0.02;
    images = 0;
    combat.air(ctx, volley, [], ...view);
    assert.equal(images, 9 + 2, '双汤预警每帧仅旋转两次，九个落点全部保留');
    assert.equal(canvases, warm + 2, '连续抛投不可逐帧新建画布');
  }
  const wh = new Game(restore('{"wins":1,"cityId":"wuhan"}'));
  for (let i = 0; i < 65; i++) wh.shots.add(0, i, 0).age = i / 60;
  const frames = [];
  const target = new Proxy(ctx, {
    get(o, key) { return key === 'drawImage' ? (_, x, y) => frames.push(x + ',' + y) : o[key]; },
  });
  for (const level of [1, 6, 1]) {
    wh.weapons[0] = level;
    fills = 0;
    combat.air(target, wh, [], ...view);
    assert.equal(canvases, warm + 3, '武汉普通和进化面束应复用一张图集');
    assert.equal(fills, level === 6 ? 32 : 0, '仅进化时为每帧绘制星芒，重开局后应恢复普通面束');
    paths = 0;
    frames.length = 0;
    combat.air(target, wh, [], ...view);
    assert.equal(paths, 0, '热干面齐射不可逐束重画曲线或星芒');
    assert.equal(frames.length, 65, '齐射时每束热干面都应保留');
    assert.ok(new Set(frames).size > 16, '热干面的摆动应随弹道年龄变化');
    assert.ok(frames.every(f => Number(f.split(',')[1]) < 168), '重新绘制后应只采样当前等级的四行面束');
  }
}

function checkLowMemory() {
  assert.equal(lowEndDevice({ getDeviceInfo: () => ({ memorySize: 2048 }) }), true);
  assert.equal(lowEndDevice({ getSystemInfoSync: () => ({ benchmarkLevel: 7 }) }), true);
  assert.equal(lowEndDevice({ getDeviceInfo: () => ({ benchmarkLevel: -1, memorySize: 0 }) }), false);
  assert.equal(
    lowEndDevice({
      getDeviceInfo() {
        throw Error();
      },
    }),
    false,
  );
  const fx = new FxPool();
  for (const hint of [true, false]) {
    fx.budget.configure(!hint, hint);
    fx.reset();
    for (let i = 0; i < 900; i++) fx.sampleFrame(16);
    assert.deepEqual([fx.budget.scale, fx.budget.limit], [0.7, 72], '低配或手动流畅不可自动升档');
  }
  fx.budget.configure(false, false);
  assert.equal(fx.budget.scale, 1);
  for (let i = 0; i < 18; i++) fx.sampleFrame(34);
  fx.budget.resume();
  for (let i = 0; i < 8; i++) fx.sampleFrame(34);
  assert.equal(fx.budget.scale, 1, '恢复后不应继承后台前的短时慢帧');
  fx.budget.memoryWarning();
  fx.budget.configure(false, false);
  fx.reset();
  assert.equal(fx.budget.limit, 72, '内存告警后本次运行保持保护');
}

function checkRetry() {
  const timer = globalThis.setTimeout;
  const queue = [];
  globalThis.setTimeout = (f) => queue.push(f);
  try {
    let attempts = 0,
      callbacks = 0;
    const img = {
      set src(value) {
        attempts++;
        if (attempts === 1) throw Error();
        if (attempts === 2) this.onerror();
        else this.onload();
      },
    };
    assert.equal(
      requestImage(img, 'cart.png', () => callbacks++),
      img,
    );
    queue.shift()();
    queue.shift()();
    assert.deepEqual([attempts, callbacks, queue.length], [3, 1, 0]);
    const reads = new Map();
    globalThis.wx = {
      getFileSystemManager: () => ({
        readFile({ filePath, success, fail }) {
          const n = (reads.get(filePath) ?? 0) + 1;
          reads.set(filePath, n);
          if (n === 1) fail();
          else success({ data: filePath });
        },
      }),
    };
    const sound = new SoundEngine();
    sound.ctx = {
      decodeAudioData(data, save) {
        save(data);
      },
    };
    sound.preloadSamples();
    for (const task of queue.splice(0)) task();
    assert.ok(reads.size >= 8 && [...reads.values()].every((n) => n === 2) && sound.getSample('bgm'));
    assert.equal(queue.length, 0);
    const material = new Set();
    sound.tone = sound.noise = () => {};
    sound.playSample = key => {
      const path = sound.getSample(key);
      assert.ok(reads.has(path), '打击音应使用已解码的本地采样');
      material.add(path);
      return true;
    };
    for (let i = 0; i < 8; i++) {
      sound.lastHitAnyMs = -100;
      sound.play('hit_' + i);
    }
    assert.equal(material.size, 8, '八道主菜应各有独立命中采样');
  } finally {
    globalThis.setTimeout = timer;
    delete globalThis.wx;
  }
}

const random = Math.random;
try {
  checkLowMemory();
  checkRetry();
  checkReuse();
  for (const cityId of ['hangzhou', 'wuhan']) for (const weapons of [
    [0, 1, 2, 5],
    [3, 4, 6, 7],
  ]) {
    const original = stress(cityId, weapons, 16.67);
    assert.deepEqual(original, stress(cityId, weapons, 34), '自动降档不应影响随机序列和战斗进程');
    assert.deepEqual(original, stress(cityId, weapons, 16.67, true), '锁定流畅不应影响随机序列和战斗进程');
  }
  checkTransforms();
  checkDraws();
} finally {
  Math.random = random;
  delete globalThis.document;
}
