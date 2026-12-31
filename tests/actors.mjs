import assert from 'node:assert/strict';
import { build } from 'esbuild';
import sharp from 'sharp';

const result = await build({ entryPoints: ['web/actors.ts'], bundle: true, format: 'esm', write: false });
const { Actors, guestPose, leaveHop, actorId } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64')
);
const actors = new Actors();
for (const key of ['guests', 'special', 'chefs']) {
  const {
    data,
    info: { width, height },
  } = await sharp('assets/resources/sprites/poses_' + key + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(width, height * 2);
  const side = width / 6;
  assert.ok(Number.isInteger(side));
  actors[key] = { width, height };
  for (let i = 0; i < 18; i++) {
    let visible = 0;
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const alpha = data[4 * ((Math.floor(i / 6) * side + y) * width + (i % 6) * side + x) + 3];
        if (alpha > 100) {
          assert.ok(x && y && x < side - 1 && y < side - 1, key + ' 动作图第 ' + (i + 1) + ' 格碰边，会串到相邻帧');
          visible++;
        }
      }
    assert.ok(visible > side * side * 0.18 && visible < side * side * 0.85, key + ' 动作图存在空帧或残留底色');
  }
}

let draw;
const finite = (...args) => assert.ok(args.every(Number.isFinite), '姿势变换必须为有限数');
const ctx = {
  transform: finite,
  rotate: finite,
  translate: finite,
  scale: finite,
  save() {},
  restore() {},
  drawImage(image, ...args) {
    finite(...args);
    draw = [image, args[0] / args[2], args[1] / args[3]];
  },
};
const pack = { base: { width: 144 }, flash: { width: 144 } };
const ids = new Set();
for (const wuhan of [false, true])
  for (let kind = 0; kind < 10; kind++) {
    const id = actorId(kind, wuhan);
    if (kind === 8) {
      assert.equal(id, -1);
      continue;
    }
    ids.add(id);
    const g = { cityId: wuhan ? 'wuhan' : 'hangzhou', player: { x: 0, y: 0 }, bossBulletCd: 2, bossInvuln: 0 };
    const e = {
      kind,
      id: 1,
      r: 24,
      age: 0,
      x: 100,
      y: 0,
      angle: 0,
      kbx: 0,
      wait: 0,
      dash: 0,
      fire: 0,
      flash: 0,
      slow: 0,
      squish: 0,
      impact: 0,
      impactHold: 0,
      impactDirX: 1,
      impactDirY: 0,
    };
    const sheet = id < 6 ? actors.guests : actors.special;
    let active = false;
    const steps = new Set();
    for (let i = 0; i < 180; i++) {
      e.age = i / 60;
      if (kind === 2 || kind === 7) e.wait = i < 40 ? 0.7 - e.age : 0;
      g.player.x = i < 110 ? 400 : 0;
      const row = guestPose(ctx, e, g, 1);
      if (row >= 3) steps.add(row);
      if (row === 0) {
        actors.guest(ctx, e, g, row, 60);
        assert.deepEqual(draw, [sheet, id % 6, 0]);
        active = true;
      }
    }
    assert.ok(active, '角色 ' + id + ' 出招或跨步帧未触发');
    if (kind !== 4 && kind !== 6) assert.equal(steps.size, 4, '角色 ' + id + ' 行走缺帧');
    Object.assign(e, { impact: 0.1, impactHold: 0.02 });
    if (kind === 7) {
      e.dash = 0.4;
      assert.equal(guestPose(ctx, e, g, 1), 0, '首领的冲刺姿势不能被连击打断');
      e.dash = 0;
    }
    const snapshot = JSON.stringify([g, e]);
    actors.guest(ctx, e, g, guestPose(ctx, e, g, -1), 60);
    assert.deepEqual(draw, [sheet, id % 6, 1]);
    actors.fed(ctx, e, g, 0.4, leaveHop(e, g, 0.4), pack);
    assert.deepEqual(draw, [sheet, id % 6, 2]);
    assert.equal(JSON.stringify([g, e]), snapshot, '绘制不可改变战斗状态');
  }
assert.equal(ids.size, 12);
for (let id = 0; id < 6; id++) {
  const g = {
    player: { x: 0, y: 0 },
    characterId: id,
    time: 300,
    clock: 3,
    hp: 80,
    hurt: 0,
    moveVx: 1,
    moveVy: 0,
    facing: 0,
    bellTimer: 0,
    dashTrail: 0.22,
    fever: 0,
    feverDuration: 8,
  };
  actors.update(g, 0);
  actors.cart(ctx, g, 0.3, pack);
  assert.deepEqual(draw, [actors.chefs, id, 0]);
  g.hurt = 0.6;
  actors.update(g, 10);
  g.clock += 0.1;
  actors.cart(ctx, g, 0.3, pack);
  assert.deepEqual(draw, [actors.chefs, id, 1]);
  g.clock += 0.2;
  actors.cart(ctx, g, 0.3, pack);
  assert.deepEqual(draw, [actors.chefs, id, 0], '决战与无尽受击后要恢复动作');
  g.hp = 0;
  if (id % 2) g.pendingRevive = true;
  else g.result = '忙不过来';
  assert.equal(actors.update(g, 150), true);
  assert.equal(actors.update(g, 310), true);
  actors.cart(ctx, g, 0.3, pack);
  assert.deepEqual(draw, [actors.chefs, id, 2]);
  assert.equal(actors.update(g, 420), false);
  Object.assign(g, { hp: 80, pendingRevive: false, result: null, dashTrail: 0, time: 4 });
  actors.update(g, 440);
  actors.cart(ctx, g, 0.3, pack);
  assert.equal(draw[0], pack.base, '续摊后必须离开趴台姿势');
}
actors.companion(ctx, { cat: 2, player: { x: 0, y: 0 } }, pack.base);
assert.deepEqual(draw, [actors.special, 0, 0]);
assert.equal(new Actors().guest(ctx, { kind: 0 }, {}, 1, 50), false, '动作图未解码时应走原图');
console.log('两城 12 位食客和 6 位摊主动作、吸金猫、续摊及 54 格透明边缘通过');

const troupe = new Actors();
troupe.special = {};
for (const pose of [0, 1, 2, 3]) {
  assert.equal(troupe.guest(ctx, { kind: 7 }, {cityId: 'chengdu'}, pose, 60), false, '班主动作应使用成都脸谱');
}
