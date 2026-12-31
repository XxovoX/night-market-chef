import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import '../taptap/check-settlement.mjs';
import { checkWuhanMap } from './wuhan-map.mjs';

// 1. 编译 game.ts 为内存 ESM 模块进行核心玩法全量测试
const built = await build({
  entryPoints: ['assets/scripts/game.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  target: ['es2020'],
});
const code = built.outputFiles[0].text;
const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const {
  Game,
  restore,
  buy,
  refundMods,
  spentModCoins,
  claimMilestone,
  isWeaponUnlocked,
  isDifficultyUnlocked,
  packageNames,
  effects,
  spiceMaxEffects,
  spiceTotalEffect,
  WEAPON_COUNT,
  MAX_SLOTS,
  MAX_WEAPON_LV,
  MAX_MOD_LEVEL,
  BOSS_MAX_HP,
  BOSS_SPAWN_TIME,
  ARENA_HALF_W,
  ARENA_MIN_Y,
  ARENA_MAX_Y,
  CITY_CHAPTERS,
  CURRENT_CITY,
  HEX_AUGMENTS,
  serializeSave,
  BUFF_DROPS,
  stoveFeedBonus,
  gingerHurtGrace,
  bookFeedBonus,
  guardedOpeningHit,
  weaponCdDiv,
  applyBossElastic,
  layeredHpScale,
  chiliOilDuration,
  rollBuffId,
  clampPerfectDashCd,
  clampFireRate,
  clampMoveMul,
  MAX_SHIELD,
  CHARACTERS,
  isCharacterUnlocked,
  advancedSpices,
  advancedSpiceTotal,
  FIRE_RATE_CAP,
  MOVE_MUL_CAP,
  rollHexTier,
  promoteHexTier,
  assembleHexOffer,
  eligibleHexes,
  MASTERY_BASE,
  pairReaction,
  isAdvancedSpiceUnlocked,
  nextRunHook,
  mechanismHexesOpen,
  gambleHexesOpen,
  ENEMY_STATS,
  MOD_COSTS,
  MILESTONES,
} = mod;

assert.equal(WEAPON_COUNT, 8);
assert.equal(MAX_SLOTS, 4);
assert.equal(MAX_WEAPON_LV, 5);
assert.equal(MAX_MOD_LEVEL, 8);
assert.equal(BOSS_MAX_HP, 30000);
assert.equal(BOSS_SPAWN_TIME, 300);
assert.equal(MAX_SHIELD, 50);

// 2. 存档读写与 6x8 局外改造测试（兼容旧版 4 项存档自动补齐 6 项）
const badSave = restore('not-json');
assert.equal(badSave.book.length, 8);
assert.deepEqual(badSave.mods, [0, 0, 0, 0, 0, 0]);
assert.deepEqual(badSave.clears, [false, false, false]);

const save = restore(JSON.stringify({ coins: 320, mods: [0, 0, 0, 0], book: [true] }));
assert.equal(save.coins, 320);
assert.equal(save.mods.length, 6);
assert.equal(save.book[0], true);
assert.equal(save.book[7], false);
assert.equal(buy(save, 0), true); // Lv.0 -> Lv.1 花 50
assert.equal(save.coins, 270);
assert.equal(save.mods[0], 1);
assert.equal(buy(save, 0), true); // Lv.1 -> Lv.2 花 110
assert.equal(save.coins, 160);
assert.equal(buy(save, 0), false); // 剩余 160 不够升 Lv.3 (210)
assert.equal(buy(save, 5), true); // 第 6 项旺火炉芯 Lv.0 -> Lv.1 花 50
assert.equal(save.mods[5], 1);
assert.equal(spentModCoins(save), 210, '已花改造金币统计应为 50+110+50=210');
const refunded = refundMods(save);
assert.equal(refunded, 210, '无损退回改造应 100% 返还已花金币');
assert.equal(save.coins, 320, '退回后金币应完全还原为初始 320');
assert.deepEqual(save.mods, [0, 0, 0, 0, 0, 0], '退回后全部改造等级应清零');
assert.equal(refundMods(save), 0, '无改造时再次退回应返回 0');

const legacyRound = restore(JSON.stringify({ coins: 12, mods: [2, 0, 0, 0, 0, 1], book: [true], clears: [true], claimed: [true] }));
const dumped = serializeSave(legacyRound);
const parsedSave = JSON.parse(dumped);
assert.equal(parsedSave.version, 2);
assert.equal(parsedSave.mods.mod_stove, 2);
assert.equal(parsedSave.mods.mod_core, 1);
assert.ok(!Array.isArray(parsedSave.mods), 'v2 改造必须写成字符串 ID 对象');
assert.ok(parsedSave.book.includes('dish_skewer'));
const roundSave = restore(dumped);
assert.deepEqual(roundSave.mods, legacyRound.mods);
assert.deepEqual(roundSave.book, legacyRound.book);
assert.deepEqual(roundSave.clears, legacyRound.clears);
assert.deepEqual(roundSave.claimed, legacyRound.claimed);

// 3. 基础投喂、掉落、升级三选一与超武进化解锁图鉴（+ 图鉴永久增伤）
let persisted = 0;
const s2 = restore(null);
const g = new Game(s2, () => {}, () => {
  persisted++;
});
const guest = g.spawn(0, 0, 0);
guest.x = 80;
guest.y = 0;
g.hit(guest, 0, 999);
assert.equal(g.fed, 1);
assert.ok(g.loot.items.length >= 1, '击杀食客应掉落经验球');
assert.ok(g.heat > 0.85, '烤串开局特质应提供额外锅气获取');

g.weapons[0] = MAX_WEAPON_LV;
g.passives[0] = 1;
g.xp = g.need;
g.offer();
assert.equal(g.choices.length, 3);
assert.ok(g.choices.includes(16), 'Lv.4 满级主菜配对应调料应提前必出招牌套餐进化');
g.choose(16);
assert.equal(g.weapons[0], 6);
assert.equal(s2.book[0], true);
assert.ok(g.bookDamageMul > 1.01, '点亮图鉴应永久提供全局投喂增伤');
assert.ok(persisted >= 1);
assert.equal(g.ace, packageNames[0]);

await checkWuhanMap(mod);

// 三端共用输入，按住不释放，拉回或被系统中断时不消耗位移。
const dashModule = await build({ entryPoints: ['web/dash.ts'], bundle: true, write: false, format: 'esm' });
const { DashGesture } = await import('data:text/javascript;base64,' + Buffer.from(dashModule.outputFiles[0].text).toString('base64'));
const gesture = new DashGesture();
const origin = { x: 10, y: 10 };
const aimed = { x: -150, y: 10 };
const fired = [];
const fire = (dir) => fired.push(dir);
assert.ok(gesture.begin(1, origin));
assert.ok(!gesture.begin(2, origin));
gesture.move(1, aimed);
gesture.release(2, aimed, fire);
assert.deepEqual(gesture.direction, { x: -160, y: 0 });
gesture.release(1, origin, fire);
gesture.begin(1, origin);
gesture.cancel();
gesture.release(1, aimed, fire);
assert.equal(fired.length, 0);
gesture.begin(1, origin);
gesture.release(1, origin, fire);
gesture.begin(1, origin);
gesture.release(1, aimed, fire);
gesture.startSwipe(1, origin, 0);
gesture.endSwipe(1, aimed, 300, fire);
gesture.startSwipe(1, origin, 0);
gesture.endSwipe(1, aimed, 100, fire);
gesture.endSwipe(1, aimed, 110, fire);
assert.deepEqual(fired, [undefined, { x: -160, y: 0 }, { x: -160, y: 0 }]);
for (const [dx, dy] of [[1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1]]) {
  for (let chef = 0; chef < 6; chef++) {
    const save = restore(null);
    save.chefs.fill(true);
    const g = new Game(save, undefined, undefined, undefined, 0, 0, chef);
    const dest = g.dashTarget(dx, dy);
    assert.ok(Math.abs(Math.hypot(dest.x, dest.y) - [150,150,110,250,150,130][chef]) < 0.001);
    assert.ok(g.dash(dx, dy));
    assert.equal(g.player.x, dest.x);
    assert.equal(g.player.y, dest.y);
    assert.ok(!g.dash(-dx, -dy));
  }
}
for (const starter of [0, 1, 4]) {
  const g = new Game(restore(null), undefined, undefined, undefined, starter);
  for (let level = 2; level <= 6; level++) {
    g.xp = g.need;
    g.offer();
    if (level === 2) {
      assert.ok(g.hexRound);
      g.choose(g.choices[0]);
    } else assert.ok(g.choices.includes(starter), '普通升级应优先提供可升级的起手主菜');
    g.choices = [];
  }
}
const eliteDrop = new Game(restore(null));
for (let i = 0; i < 2; i++) eliteDrop.effects.spawn(eliteDrop, i * 100, 0, 'buff_chili_oil', 'trash');
eliteDrop.effects.onEliteFed(eliteDrop, 0, 0);
assert.equal(eliteDrop.effects.groundCount(eliteDrop), 2);
assert.ok(eliteDrop.loot.items.some(q => q.life > 0 && q.source === 'elite'), '普通掉落占满时应让位给精英奖励');

// 4. 4 主菜 + 4 调料槽位上限守卫
const gSlot = new Game(restore(null));
gSlot.weapons = [1, 1, 1, 1, 0, 0, 0, 0];
gSlot.passives = [1, 1, 1, 1, 0, 0, 0, 0];
for (let round = 0; round < 10; round++) {
  gSlot.choices = [];
  gSlot.xp = gSlot.need;
  gSlot.offer();
  for (const cid of gSlot.choices) {
    if (cid < 8) assert.ok(cid < 4, '已满 4 把主菜时不应再推未装备的第 5 把新主菜');
    else if (cid < 16) assert.ok(cid - 8 < 4, '已满 4 种调料时不应再推未装备的第 5 种新调料');
  }
}

// 5. 8 把武器定位互补平衡、零进化倒挂与「严禁 Lv.1 满改一击秒怪」守卫
function simDps(w, lv, isBoss = false, branch = 0, cityId = 'hangzhou') {
  const gw = new Game(restore(JSON.stringify({wins:1, wuhanClears:[true], cityId})), () => {}, () => {}, () => {}, w, 0);
  assert.equal(gw.cityId, cityId);
  gw.seeded = true;
  gw.spawnIn = 999; // 单靶木桩测试不混入波次刷怪
  gw.weapons[w] = lv;
  gw.weaponBranch[w] = branch;
  const dummy = gw.spawn(isBoss ? 7 : 0, 0, 0);
  dummy.hp = dummy.maxHp = 999999;
  const distX = w === 1 ? 92 : 140;
  for (let s = 0; s < 200; s++) {
    dummy.x = distX;
    dummy.y = 0;
    dummy.wait = 999;
    gw.tick(0.05, 0, 0);
  }
  return gw.output[w] / 10;
}

const AOE_WEAPONS = new Set([1, 2, 6]); // 小笼包/火锅/臭豆腐：AOE 清杂折价定位（强群伤、温和单体）
const maxMetaSave = restore(JSON.stringify({ mods: [8, 8, 8, 8, 8, 8], book: Array(8).fill(true) }));
for (const city of CITY_CHAPTERS) for (let w = 0; w < WEAPON_COUNT; w++) {
  const dps1 = simDps(w, 1, false, 0, city.id);
  const dpsMax = simDps(w, MAX_WEAPON_LV, false, 0, city.id);
  const dps6 = simDps(w, 6, false, 0, city.id);
  const dps6Boss = simDps(w, 6, true, 0, city.id);
  if (AOE_WEAPONS.has(w)) {
    assert.ok(dps1 >= 7 && dps1 <= 36, `AOE 武器 ${w} Lv.1 单体过高或过低: ${Math.round(dps1)}`);
    assert.ok(dpsMax >= 30 && dpsMax <= 105, `AOE 武器 ${w} Lv.${MAX_WEAPON_LV} 单体应低于狙击武器: ${Math.round(dpsMax)}`);
    assert.ok(dps6 > dpsMax * 1.15, `AOE 武器 ${w} 超武出现进化倒挂: Lv.${MAX_WEAPON_LV}=${Math.round(dpsMax)}, Lv.6=${Math.round(dps6)}`);
    assert.ok(dps6Boss >= 95, `AOE 武器 ${w} 超武对 Boss 输出过低: ${Math.round(dps6Boss)}`);
  } else {
    assert.ok(dps1 >= 15 && dps1 <= 48, `单体武器 ${w} Lv.1 DPS 失衡: ${Math.round(dps1)}`);
    assert.ok(dpsMax >= 90 && dpsMax <= 190, `单体武器 ${w} Lv.${MAX_WEAPON_LV} 满级 DPS 失衡: ${Math.round(dpsMax)}`);
    assert.ok(dps6 > dpsMax * 1.15, `单体武器 ${w} 超武出现进化倒挂: Lv.${MAX_WEAPON_LV}=${Math.round(dpsMax)}, Lv.6=${Math.round(dps6)}`);
    assert.ok(dps6Boss >= 165, `单体武器 ${w} 超武对 Boss 输出过低: ${Math.round(dps6Boss)}`);
  }

  // 严禁满改造 Lv.1 单次攻击一击秒杀基础怪（大学生 38 HP / 打工人 48 HP）
  const gOne = new Game(restore(JSON.stringify({ ...maxMetaSave, cityId: city.id, wins: 1, wuhanClears:[true], chengduBook:maxMetaSave.book, wuhanBook: maxMetaSave.book })), () => {}, () => {}, () => {}, w, 0);
  gOne.seeded = true;
  gOne.spawnIn = 999;
  const mob = gOne.spawn(1, 0, 0); // 大学生 38 HP（最脆怪）
  mob.x = w === 1 ? 92 : 110;
  mob.y = 0;
  let firstDmg = 0;
  for (let s = 0; s < 40; s++) {
    mob.x = w === 1 ? 92 : 110;
    mob.y = 0;
    mob.wait = 999;
    const before = mob.hp;
    gOne.tick(0.05, 0, 0);
    if (mob.hp < before) {
      firstDmg = before - mob.hp;
      break;
    }
  }
  assert.ok(firstDmg > 0 && firstDmg < 38, `武器 ${w} 满改造 Lv.1 首击伤害 ${Math.round(firstDmg)} >= 38，会 1 击秒杀基础怪毁掉开局体验`);
}

// 5.5 群体推挤分离（Crowd Separation）与显性味觉反应（重口核爆 + 爆香麻椒油加成）验证
const gChem = new Game(restore(null));
gChem.seeded = true;
gChem.spawnIn = 999;
const eA = gChem.guests.add(0, 150, 0);
const eB = gChem.guests.add(0, 154, 0);
eA.hp = eA.maxHp = 500;
eB.hp = eB.maxHp = 500;
eA.r = eB.r = 24;
gChem.tick(0.05, 0, 0);
assert.ok(Math.abs(eA.x - eB.x) > 4.5, '重叠食客应通过群体软碰撞推挤分离');
gChem.passives[10] = 3; // 爆香麻椒油 Lv.3
const hpBeforeB = eB.hp;
gChem.hit(eA, 6, 20);
gChem.hit(eA, 0, 20);
assert.ok(
  gChem.texts.items.some((t) => t.label === '重口核爆！'),
  '臭豆腐配烤串应触发「重口核爆！」味觉反应'
);
assert.ok(hpBeforeB - eB.hp > 50, '爆香麻椒油应加成新味觉反应伤害');

// 5.6 臭豆腐密集怪群平滑击退防飞出屏幕守卫
const gKb = new Game(restore(null), () => {}, () => {}, () => {}, 6, 0);
gKb.seeded = true;
gKb.spawnIn = 999;
gKb.weapons[6] = 6;
const crowd = [];
for (let j = 0; j < 6; j++) {
  const m = gKb.guests.add(0, 70 + j * 4, (j % 2) * 4);
  m.hp = m.maxHp = 5000;
  m.r = 24;
  crowd.push(m);
}
let maxX = 0;
for (let s = 0; s < 20; s++) {
  gKb.tick(0.05, 0, 0);
  for (const m of crowd) maxX = Math.max(maxX, m.x);
}
assert.ok(maxX > 105 && maxX < 260, `密集怪群受臭豆腐击退后最大位移异常 (${Math.round(maxX)})，严禁链式叠加飞出屏幕`);

// 6. 主动技「颠勺滑步」+「完美颠勺」验证
const gDash = new Game(restore(null));
gDash.seeded = true;
const barrel = gDash.guests.add(8, 80, 0);
barrel.hp = barrel.maxHp = 48;
barrel.r = 26;
gDash.grid.rebuild(gDash.guests.items);
gDash.cool[0] = 2;
const dashed = gDash.dash(1, 0);
assert.equal(dashed, true, '颠勺滑步应成功触发');
assert.ok(gDash.player.x > 100, '颠勺滑步应朝输入方向突进');
assert.equal(gDash.perfectCount, 1, '穿过辣油桶应触发完美颠勺');
assert.ok(gDash.perfectBuff > 0, '完美颠勺应赋予攻速爆发增益');
assert.ok(gDash.dashCd <= gDash.dashMaxCd * 0.51, '完美颠勺应返还 50% 冷却');
assert.ok(gDash.cool[0] <= 1, '土哥完美颠勺应把武器当前冷却砍半');
assert.equal(g.golden[0], true, '凑齐经典搭档进化应点亮黄金配方');

// 7. 三大菜系羁绊 & 海克斯智能标签去废卡验证
const gSyn = new Game(restore(null), () => {}, () => {}, () => {}, 1, 0); // 小笼包（非辣味）
assert.equal(gSyn.synergyCount('spicy'), 0);
gSyn.weapons = [0, 1, 0, 1, 0, 1, 0, 0]; // 3 鲜香汤饮
assert.equal(gSyn.synergyLevel('fresh'), 3, '装备 3 把鲜香主菜应激活 3 件套羁绊');
gSyn.hp = gSyn.max;
gSyn.heal(25);
assert.equal(gSyn.shield, 25, '鲜香 3 件套溢出回血应转化为五星好评护盾');

// 无辣味主菜时，Lv.7 海克斯专场不应刷出 id=33(加辣不手软)
gSyn.level = 6;
gSyn.xp = gSyn.need;
gSyn.offer();
assert.ok(gSyn.hexRound);
assert.ok(!gSyn.choices.includes(33), '未装备辣味主菜时不应刷出辣味专属海克斯');

// 8. Boss 300 秒登场、暂停营业倒计时（取消 360 秒强制打烊）与二阶段狂暴
const bossSounds = [];
const gBoss = new Game(restore(null), key => bossSounds.push(key));
gBoss.time = 299.95;
gBoss.tick(0.1, 0, 0);
assert.ok(gBoss.boss, '300 秒应刷新关底 Boss');
const frozenTime = gBoss.time;
for (let s = 0; s < 40; s++) gBoss.tick(0.05, 0, 0);
assert.equal(gBoss.time, frozenTime, 'Boss 登场后营业倒计时应暂停');
assert.ok(gBoss.overtime > 1.5, 'Boss 战应计入加时决战时长');
assert.equal(gBoss.result, '', 'Boss 战不应因超时强制打烊');
// 打至 40% 血量触发二阶段聚光灯与 1.5 秒转场无敌保护
gBoss.boss.hp = gBoss.boss.maxHp * 0.4;
gBoss.tick(0.05, 0, 0);
assert.deepEqual(bossSounds.filter(key => key.startsWith('boss_')), ['boss_enter', 'boss_phase']);
assert.equal(gBoss.bossPhase, 2, 'Boss 血量低于 50% 应进入二阶段直播间狂暴');
assert.ok(gBoss.bossInvuln > 1.0, 'Boss 二阶段转场应有短暂无敌保护防秒杀');
assert.equal(gBoss.spotlights.length, 2, 'Boss 二阶段应刷新 2 道追踪聚光灯');
gBoss.bossInvuln = 0;
gBoss.hit(gBoss.boss, 0, 99999);
assert.equal(gBoss.result, '夜市销冠');

// 9. 团建大圆桌已移除；165 秒仍刷新神秘美食探子
const gEvt = new Game(restore(null));
gEvt.seeded = true;
gEvt.spawnIn = 999;
gEvt.time = 74.95;
gEvt.tick(0.1, 0, 0);
assert.equal('banquet' in gEvt, false, '公司团建大圆桌必须移除');
assert.equal(gEvt.nightEvent.title, '城管巡查');
assert.deepEqual(gEvt.choices, [105, 106]);
assert.equal(gEvt.reroll(), false);
assert.equal(gEvt.grantAdReroll(), false);
const frozen = gEvt.clock;
gEvt.tick(0.1);
assert.equal(gEvt.clock, frozen);
gEvt.choose(105);
gEvt.time = 164.95;
gEvt.tick(0.1, 0, 0);
assert.ok(gEvt.guests.items.some((e) => e.kind === 9), '165 秒应刷新神秘美食探子');

// 突发与升级、礼盒共用同一暂停，不吞奖励或在收摊后继续发牌。
{
  function event(at) {
    const g = new Game(restore(null));
    g.seeded = true;
    g.spawnIn = 999;
    g.time = g.clock = at - 0.03;
    g.tick(0.05);
    return g;
  }
  const patrol = event(75);
  const orb = patrol.loot.add(0, 580, 0);
  const magnet = patrol.loot.add(3, 590, 0);
  patrol.choose(106);
  assert.ok(patrol.guests.items.some(e => e.kind === 4 && e.wait > 0));
  patrol.clock += 10;
  patrol.tick(0.05);
  assert.equal(orb.wait, 1);
  assert.equal(magnet.wait, 0);
  const hurt = event(75);
  hurt.choose(106);
  hurt.damagePlayer(5);
  hurt.tick(0.05);
  assert.equal(hurt.challenge, undefined);
  assert.match(hurt.notice, /未能保持无伤/);
  const live = event(120);
  assert.equal(live.nightEvent.title, '网红探店');
  live.xp = live.need;
  live.choose(108);
  assert.equal(live.level, 2);
  assert.equal(live.choices.length, 3);
  assert.equal(live.guests.items.filter(e => e.mark === 1).length, 12);
  live.choose(live.choices[0]);
  live.fed += 25;
  live.tick(0.05);
  live.tick(0.05);
  assert.equal(live.bursts, 1);
  const timeout = event(120);
  timeout.choose(108);
  timeout.clock += 12;
  timeout.tick(0.05);
  assert.equal(timeout.bursts, 0);
  assert.equal(timeout.challenge, undefined);
  const rain = event(255);
  assert.equal(rain.nightEvent.title, '暴雨收摊');
  rain.coins = 51;
  const coins = rain.save.coins;
  rain.choose(110);
  rain.choose(110);
  assert.equal(rain.save.coins, coins + 51);
  assert.equal(rain.save.wins, 0);
  assert.equal(rain.continueNight(), undefined);
  const keep = event(255);
  keep.boxes = 1;
  keep.choose(109);
  assert.ok(keep.chest && keep.choices.length === 3);
  assert.equal(keep.result, '');
}

// 三档同人数，追拍档改为骑手两翼夹击。狂暴预警锁向后，弹道与五条亮线一致。
for (let difficulty = 0; difficulty < 3; difficulty++) {
  const g = new Game(restore(null), undefined, undefined, undefined, 0, difficulty);
  g.time = 300;
  g.spawnIn = 999;
  const boss = g.spawn(7, 0);
  boss.hp *= 0.42;
  boss.next = 0;
  g.tick(0.05);
  assert.equal(g.guests.items.length, 5);
  assert.equal(g.guests.items.filter(e => e.kind === 4).length, difficulty);
  assert.equal(g.enraged, false);
  boss.hp = boss.maxHp / 5;
  g.bossInvuln = 0;
  g.bossBulletCd = 0.65;
  g.tick(0.05);
  const aim = g.volleyAim;
  assert.ok(g.enraged && Number.isFinite(aim));
  g.player.y += 150;
  g.bossBulletCd = 0.01;
  g.tick(0.02);
  assert.equal(g.volleyAim, undefined);
  assert.equal(g.enemyBullets.length, 5);
  g.enemyBullets.forEach((b, i) => {
    const a = aim + (i - 2) * g.volleySpread;
    assert.ok(Math.abs(b.vx - Math.cos(a) * 230) < 0.001);
    assert.ok(Math.abs(b.vy - Math.sin(a) * 230) < 0.001);
  });
}

{
  const save = restore(null);
  let writes = 0;
  const clear = new Game(save, undefined, () => writes++);
  clear.weapons = [6, 6, 0, 0, 4, 0, 0, 0];
  clear.weaponBranch[0] = 2;
  clear.passives[0] = 3;
  clear.syncGoldenRecipes();
  clear.hexes[mod.HEX_INDEX[35]] = true;
  clear.coins = 129;
  clear.finish('夜市销冠');
  assert.equal(save.wins, 1);
  assert.equal(clear.canContinue, true, '首次通关就能继续，无需集齐印章');
  clear.claimDoubleCoins();
  const original = JSON.stringify(save);
  const night = clear.continueNight();
  assert.equal(night.coins, 129, '翻倍激励不放大无尽战斗收益');
  for (const k of ['weapons','passives','weaponBranch','golden','hexes']) {
    assert.deepEqual(night[k], clear[k]);
    assert.notEqual(night[k], clear[k]);
  }
  night.spawnIn = 999;
  night.endlessLeft = 30.01;
  night.tick(0.05);
  assert.equal(night.guests.items.filter(e => e.kind === 5).length, 2);
  for (let i = 1; i <= 5; i++) {
    night.endlessLeft = 0.02;
    night.hitstop = 0;
    night.tick(0.05);
    assert.equal(night.boss.kind, 7);
    night.boss.hp = 80;
    night.bossPopDmg = 1399;
    night.spotlights.push({x:0,y:0,r:68});
    night.cameraShot = { mode:'spot', x:0, y:0, remaining:1, delay:1, r:90 };
    night.hit(night.boss, 0, 12);
    assert.equal(night.endlessRound, i + 1, '连锁命中只能推进一轮');
    assert.equal(night.boss, undefined);
    assert.equal(night.cameraShot, undefined);
    assert.equal(night.spotlights.length, 0);
    assert.equal(night.result, '');
  }
  assert.equal(night.bankRunProgress(), 0);
  night.finish('忙不过来');
  assert.equal(night.claimDoubleCoins(), false);
  assert.equal(night.continueNight(), undefined);
  assert.equal(JSON.stringify(save), original);
  assert.equal(writes, 2);
}

// 无尽只写入本城同档最高通过轮次，轮间清除对策和上轮首领效果。
{
  const s = restore(JSON.stringify({wins: 1, wuhanClears: [true], cityId:'chengdu'}));
  const win = new Game(s);
  win.finish('夜市销冠');
  const before = serializeSave(s);
  const records = [];
  win.onNightRecord = n => records.push(n);
  const g = win.continueNight();
  g.spawnIn = 999;
  let hp = 0;
  for (const [i, pick] of [111,114,116,112,113,115].entries()) {
    g.endlessLeft = 52.01;
    g.hitstop = 0;
    g.tick(.05);
    assert.ok(g.choices.includes(pick), '长队、骑手、评审按顺序轮换');
    const time = g.clock;
    g.tick(.05);
    assert.equal(time,g.clock);
    assert.ok(!g.reroll());
    g.choose(pick);
    if (pick === 111) assert.equal(g.shield,20);
    if (pick === 114) assert.equal(g.dashMaxCd,3);
    if (pick === 116) assert.equal(g.reviewLeft,3);
    if (pick === 112) assert.ok(g.fever > 0);
    g.endlessLeft = .01;
    g.hitstop = 0;
    g.tick(.05);
    assert.ok(g.boss.maxHp > hp);
    hp = g.boss.maxHp;
    g.boss.hp = 1;
    g.hit(g.boss,0,100);
    assert.equal(g.endlessRound,i+2);
    assert.equal(g.dashMaxCd,4);
    assert.ok(!g.face);
  }
  g.finish('提前打烊');
  assert.deepEqual(records,[1,2,3,4,5,6]);
  assert.equal(serializeSave(s),before);
}

// 10. 催单骑手撞辣油桶触发超级爆燃
const gRider = new Game(restore(null));
gRider.seeded = true;
const b2 = gRider.guests.add(8, 120, 0);
b2.hp = b2.maxHp = 48;
b2.r = 26;
const rider = gRider.guests.add(4, 100, 0);
rider.hp = rider.maxHp = 68;
rider.r = 25;
rider.wait = 0;
rider.angle = 0;
gRider.tick(0.05, 0, 0);
assert.ok(b2.life <= 0, '催单骑手撞上辣油桶应立即引爆');
assert.ok(gRider.loot.items.some((l) => l.kind === 1 && l.power >= 30), '骑手撞桶超级爆燃应掉落大额金币');

// 11. 三档难度倍率 & 里程碑领奖
const gHell = new Game(restore(null), () => {}, () => {}, () => {}, 0, 2);
const hellGuest = gHell.spawn(0, 0, 0);
assert.equal(hellGuest.hp, 74, '网红不夜城食客生命应为 1.55 倍');

// 11.1 炉灶局内成长封顶与暖胃嫩姜丝接触保护
assert.deepEqual([0, 1, 2, 3].map((lv) => gingerHurtGrace(lv)), [0.25, 0.37, 0.49, 0.61]);
assert.equal(gingerHurtGrace(99), 0.61);
assert.ok(stoveFeedBonus(8, 20) <= 0.32);
assert.ok(guardedOpeningHit(28, 8, 8, 0, false) < 38, '满改炉灶开局首击不得一击喂满大学生');

// 11.2 经济与发育节奏防通胀守卫（模拟裸装连打 60 秒，严禁 15 秒满级或金币通胀）
const gPace = new Game(restore(null));
let lvAt15 = 1;
for (let s = 0; s < 1200; s++) {
  gPace.hp = gPace.max;
  if (gPace.choices.length) gPace.choose(gPace.choices[0]);
  gPace.tick(0.05, Math.cos(s * 0.05), Math.sin(s * 0.05));
  if (s === 300) lvAt15 = gPace.level;
}
assert.ok(lvAt15 <= 4, `15 秒发育过快 (Lv.${lvAt15})，不应瞬间升满第一把武器`);
assert.ok(gPace.level <= 8, `60 秒发育过快 (Lv.${gPace.level})，后期升级应有明显难度`);
assert.ok(gPace.coins <= 400, `60 秒金币产出通胀 (${gPace.coins})，会毁掉局外改造循环`);

// 11.3 反站桩挂机守卫：1 分钟满级小笼包完全不动（0 走位）必受远程拍客/霸体骑手威胁掉血
// 升级可能增加生命上限。逐帧检查走位为零时的实际掉血，种子 10 覆盖加血上限的情形。
{
  const random = Math.random;
  try {
    for (const seed of [1, 10, 1230, 1231]) {
      let state = seed;
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      const gAfk = new Game(restore(null), () => {}, () => {}, () => {}, 1, 0);
      gAfk.time = 65;
      gAfk.weapons[1] = MAX_WEAPON_LV;
      let lost = 0;
      for (let s = 0; s < 360; s++) {
        if (gAfk.choices.length) gAfk.choose(gAfk.choices[0]);
        const before = gAfk.hp;
        gAfk.tick(0.05, 0, 0);
        lost += Math.max(0, before - gAfk.hp);
      }
      assert.ok(lost > 0 && gAfk.hp < gAfk.max,
        `种子 ${seed} 满级小笼包站桩 18 秒未受伤或仍满血，检查拍客和骑手威胁（累计掉血 ${lost}，生命 ${gAfk.hp}/${gAfk.max}）`);
    }
  } finally {
    Math.random = random;
  }
}
const sMile = restore(JSON.stringify({ coins: 10, totalFed: 55, totalBursts: 2 }));
assert.equal(claimMilestone(sMile, 0), true);
assert.equal(sMile.coins, 60);
assert.equal(claimMilestone(sMile, 0), false);

// 11.4 8 把主菜全量防挂机与开局新手保护红线：前 15 秒原地不动不得直接暴毙；0 改造全程站桩不得存活超过 180 秒
for (const city of CITY_CHAPTERS) for (let w = 0; w < WEAPON_COUNT; w++) {
  const gZero = new Game(restore(JSON.stringify({wins:1, wuhanClears:[true], cityId:city.id})), () => {}, () => {}, () => {}, w, 0);
  for (let s = 0; s < 3600; s++) {
    if (gZero.choices.length) gZero.choose(gZero.choices[0]);
    gZero.tick(0.05, 0, 0);
    if (gZero.result) break;
  }
  assert.ok(gZero.time >= 15, `武器 ${w} 开局前 15 秒原地不动直接暴毙 (${gZero.time.toFixed(1)}s)，新手容错不足`);
  assert.ok(gZero.result === '忙不过来' && gZero.time <= 180, `武器 ${w} 站桩挂机存活过久 (${gZero.time.toFixed(1)}s, ${gZero.result})`);
}

// 11.5 Boss 防秒杀红线：成型双超武对 Boss 击杀耗时不得低于 18 秒
const gKillBoss = new Game(restore(null));
gKillBoss.seeded = true;
gKillBoss.weapons = [6, 0, 6, 0, 0, 0, 0, 0];
gKillBoss.passives = [3, 0, 3, 0, 0, 0, 0, 0];
gKillBoss.time = 299.95;
gKillBoss.tick(0.1, 0, 0);
assert.ok(gKillBoss.boss);
let bossSec = 0;
for (let s = 0; s < 1200; s++) {
  gKillBoss.hp = gKillBoss.max;
  gKillBoss.choices = [];
  gKillBoss.tick(0.05, 0, 0);
  bossSec += 0.05;
  if (gKillBoss.result === '夜市销冠') break;
}
assert.equal(gKillBoss.result, '夜市销冠', '成型双超武应能顺利击败 Boss');
assert.ok(bossSec >= 20 && bossSec <= 45, `双超武击杀 Boss 应在 20～45 秒内 (${bossSec.toFixed(1)}s)`);

// 11.5a Boss 加时 40 秒后停刷普通杂兵，并每 12 秒稳刷辣油桶
const gBossOvertime = new Game(restore(null));
gBossOvertime.seeded = true;
gBossOvertime.weapons = Array(8).fill(0);
gBossOvertime.time = 299.95;
gBossOvertime.tick(0.1, 0, 0);
assert.ok(gBossOvertime.boss);
gBossOvertime.overtime = 40.1;
gBossOvertime.bossOilNext = 40.1;
const ordinaryBeforeOvertime = gBossOvertime.guests.items.filter((e) => e.life > 0 && e.kind < 5).length;
gBossOvertime.spawnIn = 0;
gBossOvertime.tick(0.1, 0, 0);
assert.equal(gBossOvertime.guests.items.filter((e) => e.life > 0 && e.kind < 5).length, ordinaryBeforeOvertime);
assert.ok(gBossOvertime.guests.items.some((e) => e.life > 0 && e.kind === 8), 'Boss 加时应稳刷辣油桶');

// 11.6 同屏怪物密度守卫（模拟 60s / 180s 高强度清怪，验证最低同屏配额永不空场）
const gDense = new Game(restore(null));
gDense.time = 62;
gDense.weapons = [3, 2, 0, 0, 0, 0, 0, 0];
for (let s = 0; s < 100; s++) {
  gDense.hp = gDense.max;
  gDense.choices = [];
  gDense.tick(0.05, 0, 0);
}
const alive60 = gDense.guests.items.filter((e) => e.life > 0 && e.kind < 5).length;
assert.ok(alive60 >= 10, `1 分钟同屏食客密度过低 (${alive60})，不应出现空场找怪`);

gDense.time = 182;
for (let s = 0; s < 120; s++) {
  gDense.hp = gDense.max;
  gDense.choices = [];
  gDense.tick(0.05, 0, 0);
  const liveCameras = gDense.guests.items.filter(e => e.life > 0 && e.leave <= 0 && e.kind === 2).length;
  assert.ok(liveCameras <= 4, `高密度时可出手拍客超限 (${liveCameras})，请检查补怪上限`);
  assert.ok(gDense.enemyBullets.filter(b => b.kind === 'flash').length <= 4, '同屏闪光弹幕超出可躲避上限');
}
const alive180 = gDense.guests.items.filter((e) => e.life > 0 && e.kind < 5).length;
assert.ok(alive180 >= 26, `3 分钟网红打卡潮同屏食客密度过低 (${alive180})`);
// 验证颠勺滑步气浪可震碎周围敌方弹幕（清掉模拟结束时可能挂着的升级三选一，否则滑步会被拦住）
gDense.choices = [];
gDense.dashCd = 0;
gDense.enemyBullets.push({ x: gDense.player.x + 60, y: gDense.player.y, vx: -100, vy: 0, r: 11, life: 2, dmg: 9, kind: 'flash' });
gDense.dash(1, 0);
assert.ok(
  gDense.enemyBullets.every((b) => b.life <= 0 || (b.x - gDense.dashStart.x) ** 2 + (b.y - gDense.dashStart.y) ** 2 > 130 ** 2),
  '颠勺滑步起跳气浪应震碎周围敌方弹幕'
);

// 11.7 方案 A 渐进解锁（武器 + 难度阶梯）与微信激励闭环（复活/金币翻倍/额外刷新）测试
const freshSave = restore(null);
assert.equal(isWeaponUnlocked(freshSave, 0), true);
assert.equal(isWeaponUnlocked(freshSave, 1), true);
assert.equal(isWeaponUnlocked(freshSave, 4), true);
assert.equal(isWeaponUnlocked(freshSave, 2), false, '新档牛油火锅应默认锁定');
assert.equal(isWeaponUnlocked(freshSave, 7), false, '新档糖画转盘应默认锁定');
assert.equal(isDifficultyUnlocked(freshSave, 0), true);
assert.equal(isDifficultyUnlocked(freshSave, 1), false, '新档进阶难度应默认锁定');
assert.equal(isDifficultyUnlocked(freshSave, 2), false, '新档地狱难度应默认锁定');

const gProg = new Game(freshSave);
gProg.enableRevivePrompt = true;
// 升级不应刷出未解锁主菜(2/3/5/6/7)
gProg.level = 3;
gProg.xp = gProg.need;
gProg.offer();
for (const cid of gProg.choices) {
  if (cid < WEAPON_COUNT) assert.ok(isWeaponUnlocked(freshSave, cid), `未解锁主菜 ${cid} 不应出现在新档升级池中`);
}
// 激励额外刷新测试
gProg.rerolls = 0;
assert.equal(gProg.grantAdReroll(), true, '免费刷新用完后应支持激励额外刷新');
assert.equal(gProg.adRerollsLeft, 1);

// 成就自动解锁：2 次爆单解锁火锅(2)、30 连喂解锁牛肉丸(3)、击败大胃王解锁工夫茶(5)
gProg.choices = [];
gProg.ignite();
gProg.ignite();
assert.equal(isWeaponUnlocked(freshSave, 2), true, '单局触发 2 次满街飘香应解锁牛油火锅');
gProg.maxCombo = 30;
gProg.elitesFed = 1;
gProg.checkWeaponUnlocks();
assert.equal(isWeaponUnlocked(freshSave, 3), true, '单局达成 30 连喂应解锁手打牛肉丸');
assert.equal(isWeaponUnlocked(freshSave, 5), true, '击败深夜大胃王应解锁工夫茶');

// 倒地触发复活弹窗 -> 复活满血 + 3 秒无敌
gProg.hp = 1;
gProg.dashInvuln = 0;
gProg.hurt = 0;
const kMob = gProg.spawn(0, 0, 0);
kMob.x = gProg.player.x;
kMob.y = gProg.player.y;
gProg.tick(0.05, 0, 0);
assert.equal(gProg.pendingRevive, true, '开启复活提示时 0 血应先弹出复活挽留而非直接结束');
assert.equal(gProg.result, '');
assert.equal(gProg.revive(), true, '执行复活应成功');
assert.equal(gProg.hp, gProg.max, '复活应满血');
assert.ok(gProg.dashInvuln >= 2.9, '复活应附带 3 秒无敌护体');

// 通关普通难度解锁进阶难度 + 结算金币翻倍
gProg.coins = 120;
gProg.finish('夜市销冠');
assert.equal(isDifficultyUnlocked(freshSave, 1), true, '通关夜市试营业应解锁周末黄金周');
assert.equal(gProg.claimDoubleCoins(), true, '结算页应可领取一次本局金币翻倍');
assert.equal(gProg.coins, 240);
assert.equal(gProg.claimDoubleCoins(), false, '金币翻倍不可重复领取');

// 11.8 选卡/恢复后短时无敌保护 & 暂停重开自动保底入账验证
const gGrace = new Game(restore(null));
gGrace.xp = gGrace.need;
gGrace.offer();
gGrace.dashInvuln = 0;
gGrace.choose(gGrace.choices[0]);
assert.ok(gGrace.dashInvuln >= 0.35, '选卡结束回到战场应自动赋予短暂无敌防贴脸扣血');
gGrace.coins = 45;
gGrace.fed = 12;
const banked = gGrace.bankRunProgress();
assert.equal(banked, 45, '暂停重开或回首页应自动将本局已赚金币入账');
assert.equal(gGrace.save.coins, 45, '自动入账后存档金币应同步增加');
assert.equal(gGrace.coins, 0, '自动入账后本局未结金币应清零防重复计入');

function walkTs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = `${dir}/${name}`;
    if (statSync(full).isDirectory()) out.push(...walkTs(full));
    else if (name.endsWith('.ts')) out.push(full);
  }
  return out;
}
const scriptFiles = walkTs('assets/scripts').sort();
const webFiles = ['web.ts', ...walkTs('web').sort()];

// 12. 工程红线守卫：严禁 Box2D、严禁外部 CDN 链接、严禁残留系统 Emoji 图标、校验全部贴图存在
const emojiPat = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const spriteRefPat = /\.\/sprites\/[a-zA-Z0-9_./-]+\.(?:png|jpg)/g;
for (const file of [...scriptFiles, ...webFiles]) {
  const src = readFileSync(file, 'utf8');
  assert.ok(!/box2d/i.test(src), `${file} 不允许引入 Box2D 物理引擎`);
  assert.ok(!/https?:\/\//i.test(src), `${file} 不允许硬编码外部网络链接，需保持纯离线可运行`);
  assert.ok(!emojiPat.test(src), `${file} 禁止使用系统 Emoji 图标，请改用 assets/resources/sprites/icons/ 下的手绘 PNG 贴图`);
  for (const ref of src.match(spriteRefPat) ?? []) {
    const diskPath = `assets/resources/${ref.slice(2)}`;
    assert.ok(existsSync(diskPath), `${file} 引用的贴图不存在: ${diskPath}`);
  }
}

// 13. UI/UX 与真机发布守卫：线上禁测试清空存档按钮、禁运行时 ctx.filter、小票长按预览、触屏引导、弹窗固定关闭、无障碍标签与防误触
const webSrc = webFiles.map((file) => readFileSync(file, 'utf8')).join('\n');
const gameSrc = scriptFiles.map((file) => readFileSync(file, 'utf8')).join('\n');
const polishSrc = readFileSync('assets/scripts/polish.ts', 'utf8');
assert.ok(!webSrc.includes('btn-reset-save') && !webSrc.includes('reset-confirm-box'), 'web.ts 线上版不得暴露测试用的清空全部存档按钮');
assert.ok(!/ctx\.filter\s*=/.test(webSrc), 'web.ts 渲染循环禁止使用 ctx.filter，需用离线预烘贴图变体以保证真机满帧与旧版 iOS 兼容');
assert.ok(webSrc.includes('id="receipt-preview-overlay"') && webSrc.includes('id="receipt-preview-img"'), 'web.ts 保存小票必须提供高清图长按保存预览层以适配小红书/微信内置网页');
assert.ok(webSrc.includes('id="touch-guide"'), 'web.ts 手机端开局必须提供滑动走位轻引导');
assert.ok(!webSrc.includes('id="pause-confirm-box"') && !webSrc.includes('pause-danger-note'), 'web.ts 暂停菜单放弃操作保持干脆直达，不堆多余确认说明');
assert.ok(
  webSrc.includes('id="btn-close-shop-x"') && webSrc.includes('id="btn-close-book-x"') && webSrc.includes('id="btn-close-pause"'),
  'web.ts 所有信息/暂停弹窗头部必须保留固定关闭按钮，防止滚动时退出入口被挤出视口'
);
assert.ok(webSrc.includes('aria-label="静音开关"') && webSrc.includes('aria-label="暂停游戏"'), 'web.ts 图标按钮必须提供无障碍 aria-label');
assert.ok(webSrc.includes('visibilitychange') && webSrc.includes('autoPauseIfPlaying'), 'web.ts 必须支持切后台/失焦自动暂停保护');
assert.ok(webSrc.includes('choiceUnlockAt'), 'web.ts 升级选卡弹出必须保留短时防误触保护');
assert.ok(webSrc.includes('grid-template-columns:repeat(3,minmax(0,1fr))') && !webSrc.includes('slot-reroll-btn'), 'web.ts 三选一必须保持横向三列并排且仅保留全局刷新');
assert.ok(webSrc.includes('id="txt-lv"') && webSrc.includes('id="xp-strip"'), 'web.ts 顶部经验条必须清晰展示进度且配合等级徽章');
assert.ok(webSrc.includes('id="btn-toggle-damage"') && webSrc.includes('id="rc-damage-panel"'), 'web.ts 结算小票必须支持查看各菜品输出数值与占比明细');
assert.ok(webSrc.includes('id="victory-overlay"'), 'web.ts 喂服关底博主必须包含慢镜烟花终结演出横幅');
assert.ok(webSrc.includes('各菜品投喂输出') && webSrc.includes('总输出 ${formatDamageNum'), '导出小票 PNG 必须同步绘制各菜品输出明细与总输出');
assert.ok(webSrc.includes('const pulling') && webSrc.includes('尾迹') && polishSrc.includes("kind === 'pickup_xp'") && polishSrc.includes("kind === 'pickup_coin'"), '拾取回吸必须保留连珠音效、拾取粒子与流星尾迹收割反馈');

// 14. 结算菜品输出明细统计守卫
const gRep = new Game(restore(null));
gRep.weapons = [3, 0, 6, 0, 0, 0, 0, 0];
gRep.output = [1200, 0, 2800, 0, 0, 0, 0, 0];
const rep = gRep.getDamageReport();
assert.equal(rep.length, 2);
assert.equal(rep[0].id, 2, '输出明细应按伤害降序排列');
assert.equal(rep[0].isAce, true);
assert.equal(rep[0].isEvo, true);
assert.equal(rep[0].share, 70);
assert.equal(rep[1].share, 30);
assert.equal(gRep.totalDamage, 4000);

// 15. 喂饱离场守卫：食客吃饱后不再“原地死掉消失”，而是开心蹦跳离场（不可再被选中/受击/伤害玩家），随后自然淡出
const gLeave = new Game(restore(null));
gLeave.seeded = true;
gLeave.spawnIn = 999;
const gl = gLeave.spawn(0, 0, 0);
gl.x = 10;
gl.y = 0;
gLeave.hit(gl, 0, 999);
assert.equal(gLeave.fed, 1);
assert.ok(gl.life > 0 && gl.leave > 0, '被喂饱的食客应进入吃饱离场状态而非直接消失');
assert.notEqual(gLeave.nearest({ x: 0, y: 0 }), gl, '离场食客不可再被武器选为目标');
assert.notEqual(gLeave.highestHpTarget(), gl, '离场食客不可被死锁茶柱锁定');
const outBefore = gLeave.output[0];
gLeave.hit(gl, 0, 999);
assert.equal(gLeave.fed, 1, '离场食客不应被重复喂饱或重复计数');
assert.equal(gLeave.output[0], outBefore, '离场食客不应再受到任何投喂输出');
const hpBefore = gLeave.hp;
gLeave.hurt = 0;
for (let i = 0; i < 4; i++) gLeave.tick(0.05, 0, 0);
assert.equal(gLeave.hp, hpBefore, '离场食客贴脸也不应再伤害玩家耐心');
assert.ok(gl.x > 10, '离场食客应朝远离摊车的方向开心走开');
for (let i = 0; i < 24; i++) gLeave.tick(0.05, 0, 0);
assert.ok(!gLeave.guests.items.includes(gl), '离场演出播完后食客应自然淡出并回收对象池');
assert.ok(webSrc.includes("e.leave > 0") && webSrc.includes('吃饱啦'), 'web.ts 必须渲染吃饱开心离场动画与满足气泡');
assert.ok(!webSrc.includes('fedPops'), 'web.ts 不得退回旧的原地消失式 fedPops 演出');

assert.ok(existsSync('WORLDVIEW.md'), '世界观与文旅设定文档 WORLDVIEW.md 必须存在');

// 16. 文旅世界观「一城市一图一菜一 Boss」与首站杭州（西湖湖滨）守卫
assert.ok(CITY_CHAPTERS.length >= 1, '至少应配置首站城市章节');
assert.equal(CURRENT_CITY.order, 1);
assert.equal(CURRENT_CITY.city, '杭州');
assert.equal(CURRENT_CITY.mapName, '西湖湖滨');
assert.equal(CURRENT_CITY.dish, '龙井虾仁');
assert.ok(CURRENT_CITY.bossName.includes('500万粉'), '首站 Boss 应为 500万粉毒舌探店博主');
assert.ok(CURRENT_CITY.hashtag.includes('美食荒漠'), '首站话题保留杭州美食荒漠');
assert.equal(CURRENT_CITY.menuHook, '谁说杭州是美食荒漠？食客正追着美食跑');
for (const key of [
  'station',
  'introLine',
  'dishEffect',
  'bossIntroLine',
  'bossTauntStart',
  'bossTauntWave',
  'bossTauntSpawn',
  'bossTauntPhase2',
  'bossFeedPopup',
  'victoryTitle',
  'victorySub',
  'lore',
]) {
  assert.ok(String(CURRENT_CITY[key] || '').length > 0, `城市章节字段 ${key} 不得为空`);
}
assert.ok(CURRENT_CITY.bossFeedPopup.includes('美食荒漠') && CURRENT_CITY.victorySub.includes('美食荒漠'), '喂服 Boss 后的文案必须完成「美食荒漠 → 真香」的反转闭环');
assert.ok(
  Array.isArray(CURRENT_CITY.culture) &&
    CURRENT_CITY.culture.includes('西湖湖滨') &&
    CURRENT_CITY.culture.includes('断桥') &&
    CURRENT_CITY.culture.includes('雷峰塔') &&
    CURRENT_CITY.culture.includes('三潭印月') &&
    CURRENT_CITY.culture.includes('龙井茶'),
  '城市章节应包含西湖湖滨真实文旅风物标签'
);
assert.ok(!gameSrc.includes('南宋御街') && !webSrc.includes('南宋御街'), '旧地名「南宋御街」不得再残留于游戏代码');

// 首站西湖湖滨北侧水面边界守卫：玩家移动/冲刺与食客刷出均不得越过汉白玉石栏杆踩进湖水
assert.ok(ARENA_MIN_Y >= -300 && ARENA_MIN_Y < 0 && ARENA_MAX_Y >= 500, '西湖湖滨北边界 ARENA_MIN_Y 必须精准卡在石栏杆前');
const gLake = new Game(restore(null));
gLake.seeded = true;
gLake.spawnIn = 999;
for (let i = 0; i < 60; i++) gLake.tick(0.05, 0, -1);
assert.ok(gLake.player.y >= ARENA_MIN_Y, '玩家持续向北移动不得越过西湖石栏杆入水');
gLake.facing = -Math.PI / 2;
gLake.dashCd = 0;
gLake.dash();
assert.ok(gLake.player.y >= ARENA_MIN_Y, '玩家朝北颠勺突进也不得穿入西湖水面');
for (let i = 0; i < 20; i++) gLake.spawn(0, -Math.PI / 2);
for (const e of gLake.guests.items) {
  assert.ok(e.y >= ARENA_MIN_Y - 10, `食客不得在西湖水面刷出 (y=${e.y})`);
}

// 首站城市限定招牌菜：龙井虾仁定时茶香回甘回血（18 秒一次，回 1 点耐心）
const gCity = new Game(restore(null));
gCity.seeded = true;
gCity.spawnIn = 999;
gCity.hp = 40;
gCity.cityDishCd = 0.01;
gCity.tick(0.05, 0, 0);
assert.equal(gCity.hp, 41, '首站限定菜龙井虾仁到点应触发茶香回甘回复 1 点耐心');
assert.equal(gCity.cityDishCd, CURRENT_CITY.dishInterval, '龙井虾仁触发后应按城市配置周期重新计时');
assert.equal(gCity.notice, CURRENT_CITY.introLine, '开局播报应展示当前城市章节开场白');
assert.ok(gameSrc.includes('this.city.bossTauntStart') && gameSrc.includes('this.city.bossTauntPhase2') && gameSrc.includes('this.city.bossIntroLine'), 'Boss 与探店博主的台词必须读取城市章节配置，而非写死通用文案');
assert.ok(webSrc.includes('id="menu-city"') && webSrc.includes('id="book-city-card"') && webSrc.includes('game.city.bossFeedPopup'), '首页站牌、图鉴城市卡与喂服反转文案必须接入城市章节');
assert.ok(!webSrc.includes('plaqueGrad') && !webSrc.includes('propSprites') && webSrc.includes('game.city.victoryTitle'), '西湖湖滨实景图本身已具完整地标与建筑细节，场内不得叠画多余文字木牌或旧摆件贴图，胜利横幅需联动城市章节');
assert.ok(!/^export const CITY_CHAPTERS[\s\S]*id: 'hangzhou'/.test(webSrc), '城市章节数据源应维护在 game.ts 而非 web.ts');

// 17. 后期性能与渲染管线守卫：设备像素点对点画布、动态清晰度、预渲染光晕贴图、视口剔除、遮罩降帧与飘字硬上限
assert.ok(
  webSrc.includes('let renderQuality = 1') && webSrc.includes('const baseDpr = Math.min(window.devicePixelRatio || 1, 1.5)') && webSrc.includes('Math.round(cssW * baseDpr * renderQuality)'),
  '画布必须按设备物理像素封顶 1.5x 渲染并支持动态清晰度降档'
);
assert.ok(!webSrc.includes('canvas.width = Math.round(VIEW_W * dpr)'), '不得回退到固定 750×dpr 超采样画布造成 3~4 倍像素填充');
assert.ok(
  webSrc.includes('makeRadialTex') && webSrc.includes('warmGlowTex') && webSrc.includes('makeCombatFx(allocate, compact)') && webSrc.includes('combat.ground(') && webSrc.includes('combat.air(') && webSrc.includes('xpOrbTex') && webSrc.includes('coinOrbTex'),
  '光晕/油池/香气波/经验金币球必须走预渲染贴图，禁止每帧重建径向渐变'
);
assert.ok(webSrc.includes('visL') && webSrc.includes('idleSceneAccum') && !webSrc.includes('ctx.clearRect(0, 0, VIEW_W, viewH)'), 'drawScene 必须保留视口剔除、遮罩降帧并去掉冗余全屏 clearRect');
assert.ok(webSrc.includes('id="hud-fed"') && webSrc.includes('id="hud-coins"') && webSrc.includes('setText(') && webSrc.includes('id="danmaku-item"'), 'HUD 高频数值必须走文本节点增量更新，弹幕不得每帧重建 innerHTML');
const fxDrawSrc = polishSrc.slice(polishSrc.indexOf('draw(ctx: CanvasRenderingContext2D, left'), polishSrc.indexOf('class SoundEngine'));
assert.ok(fxDrawSrc.length > 100 && !fxDrawSrc.includes('ctx.save()') && !fxDrawSrc.includes('ctx.translate('), 'FxPool.draw 必须保持零 save/restore/translate 的轻量绘制');
assert.ok(polishSrc.includes('lastHitAnyMs') && polishSrc.includes('lastHitAnyMs < 34'), '全武器命中音必须保留全局节流，避免后期音频节点风暴');
const gPop = new Game(restore(null));
for (let i = 0; i < 100; i++) gPop.popup(gPop.player, `x${i}`, '#fff', -2);
assert.ok(gPop.texts.items.length <= 40, '普通飘字必须有硬上限，避免后期出现数百条同屏文字拖垮 Canvas 文本描边');
gPop.popup(gPop.player, '关键播报', '#fff', -3, true);
for (let i = 0; i < 100; i++) gPop.popup(gPop.player, '强制' + i, '#fff', -3, true);
assert.equal(gPop.texts.items.length, 40, '强制播报不能绕开总上限');
assert.equal(gPop.texts.items.at(-1).label, '强制99');

{
  const sounds = [];
  const run = new Game(restore(null), key => sounds.push(key));
  const guest = run.spawn(0);
  guest.hp = guest.maxHp = 5000;
  const { x, y } = guest;
  run.hit(guest, 0, 12);
  run.hit(guest, 0, 12);
  assert.deepEqual([guest.x, guest.y, guest.kbx, guest.kby, run.hitstop], [x, y, 0, 0, 0]);
  assert.equal(run.texts.items.length, 1, '同目标的密集普通命中应合并');
  assert.equal(Number(run.texts.items[0].label), Math.round(5000 - guest.hp));
  run.texts.items[0].life = 0.68;
  run.hit(guest, 0, 12);
  assert.equal(run.texts.items.length, 2, '超过合并窗口应重新弹出数字');
  run.passives[3] = 13; // 强制一次暴击，验证分组与局部停顿。
  run.hit(guest, 0, 12);
  assert.ok(guest.impactHold > 0.03 && guest.impactHold < 0.05);
  assert.ok(guest.impactHeavy && guest.flash && run.impactPulse && !run.hitstop);
  assert.equal(run.texts.items.length, 3);
  assert.ok(sounds.includes('crit') && run.texts.items[2].label.endsWith('!'));
  run.impactPulse = 0.03;
  run.hit(guest, 0, 12);
  assert.equal(run.impactPulse, 0.03, '连击不能持续重置镜头');
  const elite = run.spawn(5);
  elite.hp = 1;
  run.hit(elite, 0, 50);
  assert.ok(sounds.includes('finish_heavy') && elite.leave > 0 && run.impactPower > 2);
  guest.life = 0;
  run.guests.sweep();
  const reused = run.spawn(0);
  assert.equal(reused, guest);
  assert.deepEqual([reused.impactDish, reused.impactHold, reused.impactDirX, reused.impactDirY], [-1, 0, 0, 0]);
  assert.ok(!reused.impact && !reused.impactHeavy && !reused.flash, '回收的食客不能继承亮帧和停顿');
}
{
  const sound = [];
  const run = new Game(restore(null), key => sound.push(key));
  const boss = run.spawn(7);
  boss.hp = 1;
  run.hit(boss, 0, 100);
  assert.ok(boss.impactHold > 0.08 && sound.includes('boss_finish'));
  assert.ok(run.result && boss.leave && run.impactAmplitude);
  run.advanceFeedback(0.2);
  assert.ok(!boss.flash && !run.impactAmplitude && boss.leave > 0 && boss.leave < 1.6,
    '进入胜利慢镜后仍要结束首领的命中停顿和镜头微震');
}
{
  const unique = new Set();
  for (let i = 0; i < 6; i++) {
    const png = readFileSync('assets/resources/sprites/cart' + (i ? '_' + i : '') + '.png');
    unique.add(png.toString('base64'));
    assert.ok(png.length <= 16384);
    assert.ok(mod.CHARACTERS[i].blurb.match(/\d/), '选角需保留可量化的玩法差异');
  }
  assert.equal(unique.size, 6, '摊车不能复用同一张图片');
  const impact = readFileSync('assets/resources/sprites/impact.png');
  assert.deepEqual([impact.readUInt32BE(16), impact.readUInt32BE(20)], [576, 576], '八菜命中和收尾爆点应为 3×3 格');
  const sheet = readFileSync('assets/resources/sprites/combat.png');
  assert.deepEqual([sheet.readUInt32BE(16), sheet.readUInt32BE(20)], [768, 768], '特效图集应为 4×4 格，每格 192 像素');
}


{
  for (let i = 0; i < 8; i++) {
    const sound = [];
    const r = new Game(restore(null), key => sound.push(key));
    const e = r.spawn(0);
    e.hp = e.maxHp = 5000;
    r.hit(e, i, 10);
    assert.equal(e.impactDish, i);
    assert.ok(e.impactHold > 0 && e.impactHold < 0.03 && sound.includes('hit_' + i));
    r.combo = [9, 24, 49, 99][i % 4];
    e.hp = 1;
    r.hit(e, i, 99);
    assert.ok(e.leave > 0 && e.impactHold > 0.05 && !r.hitstop);
    assert.ok(sound.includes('combo_' + (i % 4)) && r.comboFlash && r.comboTimer === r.comboDuration);
    r.advanceFeedback(0.5);
    assert.equal(r.comboFlash, 0);
    r.xp = r.need;
    r.offer();
    assert.ok(r.levelFlash > 0);
    r.choices = [16 + i];
    r.choose(16 + i);
    assert.ok(!r.levelFlash && r.evolutionDish === i && r.evolutionTime && sound.includes('evolve'));
  }
}

// 18. 视口剔除正确性、饱腹进度条与双端离场同步守卫
assert.ok(
  ['web.ts', 'wx/render.ts'].every(file => readFileSync(file, 'utf8').includes('guestDrawPadding(e, isTelegraph)')),
  '网页和小游戏必须共用食客剔除规则，预警可见范围由性能测试验证'
);
assert.ok(
  webSrc.includes('e.hp / mhp') && !webSrc.includes('残血一口喂饱') && !gameSrc.includes('残血一口喂饱'),
  '投喂进度条应保持由满到空的直觉单层显示，且文案统一避免打怪残血口吻'
);
const cocosSrc = readFileSync('assets/scripts/NightMarket.ts', 'utf8');
assert.ok(cocosSrc.includes('e.leave > 0'), 'NightMarket.ts 微信/Cocos 端渲染必须同步区分吃饱离场食客');

// 19. 离线采样音频预算（<= 500KB，禁机械 AI 语音）+ 前 45 秒脚本化微型高潮 + 增益光阵与动态细节守卫
const audioRefPat = /\.\/audio\/[a-zA-Z0-9_.-]+\.m4a/g;
const audioRefs = [...new Set(polishSrc.match(audioRefPat) ?? [])];
assert.ok(audioRefs.length >= 8, `离线音频采样数不足 (${audioRefs.length})，应包含 BGM + 真实感短音效`);
assert.ok(!audioRefs.some((r) => r.includes('vo_')), '禁止引入生硬的机械 AI 语音文件');
const packedAudio = readdirSync('assets/resources/audio').filter(name => name.endsWith('.m4a'));
assert.deepEqual(audioRefs.slice().sort(), packedAudio.map(name => './audio/' + name).sort(), '每段包内音频都要登记并计入预算');
let audioBytes = 0;
for (const ref of audioRefs) {
  const diskPath = `assets/resources/${ref.slice(2)}`;
  assert.ok(existsSync(diskPath), `离线音频文件缺失: ${diskPath}`);
  audioBytes += statSync(diskPath).size;
}
assert.ok(audioBytes <= 500 * 1024, `离线音频总体积 ${(audioBytes / 1024).toFixed(1)} KB 超出 500 KB 红线`);
assert.ok(webSrc.includes('wheelAngle') && webSrc.includes('guestPose(ctx, e,') && readFileSync('web/battle-draw.ts', 'utf8').includes('age * 6.2 + e.id * 0.7') && !webSrc.includes('踩上增益'), 'web.ts 必须包含摊车动态车轮、食客 2 帧步态与纯视觉翠绿增益光阵（禁止在地面井盖硬贴说明文字）');

// 开市节奏：15 秒首只辣油桶，不再有井盖，38 秒不再白送磁铁
const gOpen = new Game(restore(null));
gOpen.seeded = true;
gOpen.spawnIn = 999;
gOpen.time = 14.95;
gOpen.tick(0.1, 0, 0);
assert.ok(gOpen.guests.items.some((e) => e.kind === 8 && e.life > 0), '15 秒应刷新首只爆香辣油桶');
assert.equal('vents' in gOpen, false, '蒸汽井盖必须移除');
gOpen.time = 37.95;
gOpen.tick(0.1, 0, 0);
assert.ok(!gOpen.loot.items.some((l) => l.kind === 3), '38 秒不得再白送吸金磁铁');

// 18. 首页极简海报化布局守卫：去掉多层卡片/描边框堆叠，控件收进单一轻面板，保留全部功能入口
assert.ok(
  webSrc.includes('class="menu-hero" id="menu-city"') && webSrc.includes('class="menu-panel"') && webSrc.includes('class="dock-links"'),
  '首页必须保持海报式极简布局：顶部标题区 + 底部单一轻面板 + 次级文字入口'
);
assert.ok(
  webSrc.includes('id="diff-bar"') && webSrc.includes('id="btn-starter-pick"') && webSrc.includes('id="starter-picker-grid"') && webSrc.includes('id="btn-start"') && webSrc.includes('id="btn-shop"') && webSrc.includes('id="btn-book"') && webSrc.includes('id="menu-goal"'),
  '首页极简改版不得移除难度、主菜、开始出摊、改造、图鉴与里程碑入口'
);
assert.ok(
  !webSrc.includes('brand-plaque') && !webSrc.includes('city-banner') && !webSrc.includes('goal-strip') && !webSrc.includes('starter-chip') && !webSrc.includes('diff-chip') && !webSrc.includes('menu-pill'),
  '首页不得回退到多层描边卡片/胶囊堆叠的旧版布局'
);
assert.ok(
  webSrc.includes('btn.className = `starter-card') && webSrc.includes('btn.className = `diff-tab') && webSrc.includes('class="menu-dish-note"'),
  '首页主菜需为当前摘要入口 + 独立网格选择器、难度为文字页签、城市限定菜为一行轻注释'
);
assert.ok(
  /\.menu-chip\{[^}]*border-radius:0/.test(webSrc) &&
    /\.menu-panel\{[^}]*border-radius:0/.test(webSrc) &&
    /\.btn-start-main\{[^}]*border-radius:0/.test(webSrc) &&
    webSrc.includes('class="menu-foot-row"') &&
    webSrc.includes('menu-sound-link'),
  '首页必须保持方案 B 极简画卷左菜单：无圆角胶囊与底部卡片，8+ 落位左下角，音效开关放在右下底栏'
);
assert.ok(
  webSrc.includes('id="starter-overlay"') &&
  webSrc.includes('id="starter-picker-grid"') &&
  webSrc.includes('grid-template-columns:repeat(2,minmax(0,1fr))') &&
  webSrc.includes('.starter-pick{') &&
  webSrc.includes('.starter-card{position:relative') &&
  !webSrc.includes('starter-bar') &&
  !webSrc.includes('starter-opt'),
  '主菜数量增长只在独立弹窗双列网格内纵向滚动：首页恒定显示当前所选摘要，不再单行横滑或裁切'
);

// 20. 「复杂留给系统，体验留给用户」UX 守卫：只展示已解锁内容、自动入账、触控热区、统一关闭与反馈
assert.ok(
  !webSrc.includes('starter-lock') &&
    !webSrc.includes('diff-lock') &&
    !webSrc.includes('for (const i of unlockedWeapons)') &&
    webSrc.includes('for (let i = 0; i < WEAPON_COUNT; i++)') &&
    webSrc.includes('WEAPON_UNLOCK_HINTS[i]'),
  '主菜选择器像摊主一样列出未解锁项和解锁条件，不使用旧锁图标'
);
assert.ok(
  webSrc.includes("unlockedDiffs.length <= 1") && webSrc.includes('id="diff-row"') && !webSrc.includes('diff.locked'),
  '仅 1 档难度可用时必须整行隐藏难度行，解锁第 2 档后才出现页签'
);
assert.ok(
  webSrc.includes('book-unlock-pill') && webSrc.includes('主菜解锁：') && webSrc.includes('WEAPON_UNLOCK_HINTS[i]') && webSrc.includes('id="tab-book-recipes"') && webSrc.includes('id="tab-book-city"'),
  '图鉴必须分招牌菜谱与城市风物两页，并将未解锁主菜条件直接嵌入对应菜谱卡中'
);
assert.ok(
  !webSrc.includes('btn-claim-goal') && !webSrc.includes('claimable') && webSrc.includes('claimMilestone(save, idx)') && webSrc.includes('自动入账'),
  '里程碑达成后必须由系统自动入账并提示，不再让玩家手动点领奖'
);
assert.ok(
  webSrc.includes('<div class="menu-chip" id="menu-coins"') && !webSrc.includes("menu-coins').onclick"),
  '金币胶囊必须为纯展示元素，不再暗藏跳转改造页的隐形点击'
);
assert.ok(
  webSrc.includes('class="menu-age-link" id="btn-age-tip"') && !webSrc.includes('class="menu-age"') && webSrc.includes('id="menu-footer"'),
  '适龄提示 8+ 需移到页脚合规区文字链，不再挤在顶部工具区'
);
assert.ok(
  webSrc.includes('.icon-btn::after') && webSrc.includes('.modal-close::after') && webSrc.includes('min-height:44px') && webSrc.includes('.menu-link{min-height:44px'),
  '首页入口与弹窗图标按钮必须保证 ≥44px 触控热区'
);
assert.ok(
  !webSrc.includes('id="shop-hint"') && !webSrc.includes("maxed || lack > 0 ? 'disabled'") && webSrc.includes('出摊赚金币后可升级') && webSrc.includes('升级 · ${cost} 金币') && webSrc.includes('id="btn-refund-shop"'),
  '改造页金币不足按钮不得 disabled 吞点击，去掉挤变形列表的顶部常驻横幅，并提供无损退回金币按钮'
);
assert.ok(
  !webSrc.includes('完成并返回') && !webSrc.includes('我知道了') && webSrc.includes('id="btn-close-shop"') && webSrc.includes('id="btn-close-age"') && webSrc.includes('id="btn-close-revive-x"') && webSrc.includes('id="btn-close-receipt-preview-x"'),
  '改造/图鉴/排行/适龄/复活/小票预览弹窗关闭动作必须统一完整'
);
assert.ok(
  webSrc.includes("summary.textContent = '收起菜品输出明细'") && webSrc.includes("btn.classList.toggle('open', willOpen)"),
  '结算小票输出明细按钮必须可再次点击收回并切换文案'
);
assert.ok(
  webSrc.includes('hud-msg-slot') && webSrc.includes('id="boss-danmaku"') && webSrc.includes('同一时刻只显示一条'),
  '普通播报、博主挑衅与二阶段弹幕必须共用同一 HUD 消息位串行显示，避免互相挤压'
);
assert.ok(
  webSrc.includes('step-dash') && webSrc.includes('拖动技能瞄准，松手冲刺') && webSrc.includes('滑动屏幕移动摊车') && webSrc.includes('id="touch-guide-label"'),
  '触屏开局只能出现单条顺序引导：先滑动走位，再指向右下角颠勺冲刺'
);
assert.ok(
  webSrc.includes('锅气爆发 ${game.fever.toFixed(1)}s') && gameSrc.includes('食客胃口 1.25x') && !gameSrc.includes('血量 1.25x'),
  '难度说明统一使用「食客胃口」，满锅气狂热统一显示「锅气爆发 Xs」'
);
assert.ok(
  !webSrc.includes('满血复活') && !webSrc.includes('回血') && !gameSrc.includes('满血复活') && !gameSrc.includes('回血') && !gameSrc.includes('满街飘香') && !webSrc.includes('爆单') && !gameSrc.includes('爆单'),
  '术语必须彻底拆分为「锅气爆发 / 夜宵高峰 / 忙不过来」，不得残留爆单一词多义或满血/回血/满街飘香旧术语'
);
assert.ok(
  webSrc.includes('.btn-reward{') && webSrc.includes('.rank-item{') && webSrc.includes('.rank-idx{') && !webSrc.includes('投喂量 +${lv * 5}%') && !webSrc.includes('击退+\\n') && !gameSrc.includes('击退+（'),
  '激励按钮与排行榜样式不得缺失，改造数值(+4%/级)与调料击退(+18%)文案必须与核心玩法一致'
);
assert.ok(
  webSrc.includes('drawOffscreenArrows') && webSrc.includes('添菜上新') && webSrc.includes('receipt-scroll') && webSrc.includes('stampSlam') && !webSrc.includes('drawLanterns(now);\n    if (!vigGrad)'),
  '必须具备屏外目标方向箭头、中式木牌三选一、小票独立滚动固定底栏与盖章仪式感，且战斗顶栏不再穿帮绘灯笼'
);
assert.ok(
  webSrc.includes('.toast.menu-toast') && webSrc.includes("el.classList.toggle('menu-toast', onHome)"),
  '首页 Toast 必须避开顶部入口与底部面板，贴顶金币下沿不遮挡主视觉'
);
assert.ok(
  webSrc.includes("url('./sprites/ui/card_silver.png')") &&
  webSrc.includes("url('./sprites/ui/card_gold.png')") &&
  webSrc.includes("url('./sprites/ui/card_prism.png')") &&
  !webSrc.includes('class="hex-crown"') &&
  !webSrc.includes('class="hex-gem"'),
  '三选一卡框必须使用手绘白银/黄金/棱彩透明底素材，不得回退为程序 CSS 伪边框'
);

// 21. 独立游戏界面设计规范守卫（UI_DESIGN_SPEC.md）：双字体离线包、5 级字号层级、暖夜两层材质、严格 4px 栅格与 8~40px 圆角
assert.ok(existsSync('UI_DESIGN_SPEC.md'), '独立游戏界面设计规范文档 UI_DESIGN_SPEC.md 必须存在');
assert.ok(webSrc.includes("export const GAME_TITLE = '真香幸存者'"), '对外正式名必须是《真香幸存者》');
assert.ok(!webSrc.includes('夜市颠勺王'), '玩家可见文案不得残留旧名《夜市颠勺王》');
assert.ok(readFileSync('build.mjs', 'utf8').includes('<title>真香幸存者</title>'), '浏览器标题必须是《真香幸存者》');
const fontRefs = [...new Set(webSrc.match(/\.\/fonts\/[a-zA-Z0-9_.-]+\.woff2/g) ?? [])];
assert.ok(
  fontRefs.length >= 3 && fontRefs.some((r) => r.includes('smiley-sans')),
  'web.ts 需通过离线 @font-face 引入展示体（得意黑子集）与 Geist / Geist Mono 字体文件'
);
let fontBytes = 0;
for (const ref of fontRefs) {
  const diskPath = `assets/resources/${ref.slice(2)}`;
  assert.ok(existsSync(diskPath), `缺失离线字体文件: ${diskPath}`);
  fontBytes += statSync(diskPath).size;
}
assert.ok(fontBytes <= 260 * 1024, `离线字体体积 ${(fontBytes / 1024).toFixed(1)} KB 超出 260 KB 预算`);

const stylesMatch = webSrc.match(/const STYLES = `([\s\S]*?)`;/);
assert.ok(stylesMatch, 'web.ts 中应包含 STYLES 样式表');
const cssText = stylesMatch[1].replace(/\/\*[\s\S]*?\*\//g, '');
assert.ok(
  cssText.includes('--font-display:"Smiley Sans"') &&
    cssText.includes('--surface:#181311') &&
    cssText.includes('--surface-soft:#231c18') &&
    cssText.includes('--ink:#f6f1ea') &&
    cssText.includes('--ink-muted:#a89d93') &&
    cssText.includes('--paper-ink:#181818') &&
    cssText.includes('--paper-muted:#6a6a6a') &&
    cssText.includes('.modal-title{margin:0;font-family:var(--font-display);font-size:22px'),
  '弹窗需遵循独立游戏双字体与暖夜两层材质规范（得意黑 22px 标题 + #181311/#231C18 + #F6F1EA/#A89D93，小票保留 #181818/#6A6A6A）'
);
for (const m of cssText.matchAll(/(?:padding|margin|gap)(?:-(?:top|right|bottom|left))?:([^;{}]+)/g)) {
  const val = m[1].replace(/!important/g, '').trim();
  for (const pxMatch of val.matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
    const px = Number(pxMatch[1]);
    assert.equal(px % 4, 0, `CSS 间距值 "${m[0]}" 中的 ${px}px 不是 4px 整数倍，请调整为 4px 倍数`);
  }
}
for (const m of cssText.matchAll(/border-radius:([^;{}]+)/g)) {
  const val = m[1].replace(/!important/g, '').trim();
  assert.ok(!val.includes('%') && !val.includes('999px'), `圆角 "${m[0]}" 需使用 8px~40px 的具体像素值，避免 50%/999px`);
  for (const pxMatch of val.matchAll(/(\d+(?:\.\d+)?)px/g)) {
    const px = Number(pxMatch[1]);
    assert.ok(px === 0 || (px >= 8 && px <= 40), `圆角 "${m[0]}" 中的 ${px}px 超出 8px~40px 规范范围`);
  }
}
assert.ok(!webSrc.includes('id="order-dock"'), '临时订单面板 #order-dock 必须随旧机制一起移除');

// 22. 升级选卡“只写本次增量、满级才揭晓满级效果”文案规范守卫
assert.equal(effects.length, WEAPON_COUNT, '调料基础效果数组长度必须等于主菜数量');
assert.equal(spiceMaxEffects.length, WEAPON_COUNT, '调料满级质变数组长度必须等于主菜数量');
for (let i = 0; i < WEAPON_COUNT; i++) {
  assert.ok(!effects[i].includes('满级'), `effects[${i}] 不得在基础文案中剧透满级效果，请仅写单级增量`);
  const lv1 = spiceTotalEffect(i, 1);
  const lv2 = spiceTotalEffect(i, 2);
  const lv3 = spiceTotalEffect(i, 3);
  assert.ok(!lv1.includes(spiceMaxEffects[i]) && !lv2.includes(spiceMaxEffects[i]), `调料 ${i} 在 Lv.1/Lv.2 提示中不得提前显示满级效果`);
  assert.ok(lv3.includes(spiceMaxEffects[i]), `调料 ${i} 满级 Lv.3 提示必须包含对应满级效果`);
}
assert.ok(spiceTotalEffect(0, 1).includes('-8%') && spiceTotalEffect(0, 2).includes('-16%') && spiceTotalEffect(0, 3).includes('-24%'));
const deltaBlock = webSrc.match(/const SPICE_DELTA_DESC = \[([\s\S]*?)\];/);
const maxBlock = webSrc.match(/const SPICE_MAX_DESC = \[([\s\S]*?)\];/);
assert.ok(deltaBlock && maxBlock, 'web.ts 必须将调料升级文案拆分为 SPICE_DELTA_DESC（常规增量）与 SPICE_MAX_DESC（升至满级）');
assert.ok(!deltaBlock[1].includes('满级') && !webSrc.includes('满级：'), '未满级调料选卡禁止标注“满级：”未来效果');
assert.ok(
  webSrc.includes('desc: hitsMax ? SPICE_MAX_DESC[idx] : SPICE_DELTA_DESC[idx]') &&
    webSrc.includes('spiceTotalEffect(id, lv)') &&
    !HEX_AUGMENTS.some((h) => h.desc.includes('顿帧') || h.desc.includes('辣味投喂量 +35%')),
  '升级三选一必须仅在升至满级时显示满级质变，装备提示需按当前等级汇总，且绝活文案不得含术语黑话或与数值不符'
);

// 24. Phase 1 三乘区、Boss 弹性承伤、增益掉落与旧机制清除
assert.equal(Math.round(stoveFeedBonus(8, 1) * 1000), 160);
assert.equal(Math.round(stoveFeedBonus(8, 10) * 1000), 304);
assert.equal(bookFeedBonus(8), 0.12);
assert.ok(guardedOpeningHit(16, 8, 8, 0.15, true) < 38, '满改满图鉴再加角色面板，对味首击仍不得秒杀大学生');
assert.equal(weaponCdDiv(99, true), 0.45);
assert.ok(new Game(restore(null)).dashMaxCd >= 1.8);
assert.equal(clampPerfectDashCd(0.4), 0.9);
assert.equal(BUFF_DROPS.length, 5);
assert.ok(BUFF_DROPS.every((b) => b.magnetic === false));
assert.equal(BUFF_DROPS.reduce((sum, b) => sum + b.weight, 0), 100);
assert.deepEqual(BUFF_DROPS.map((b) => b.duration), [10, 3, 0, 9, 8]);
assert.equal(chiliOilDuration(true, true), 16.5);
assert.equal(chiliOilDuration(false, false), 10);
assert.equal(rollBuffId(0), 'buff_chili_oil');
assert.equal(layeredHpScale(0, 1), 1);
assert.ok(layeredHpScale(5, 0) >= 2.4 && layeredHpScale(5, 0) <= 2.8, '人海打工人 5 分钟血量应保持脆度以维持割草爽感');
assert.ok(layeredHpScale(5, 1) >= 2.3 && layeredHpScale(5, 1) <= 2.7, '人海大学生 5 分钟血量应保持脆度以维持割草爽感');
assert.ok(layeredHpScale(5, 2) >= 3.0 && layeredHpScale(5, 2) <= 3.5, '中坚怪 5 分钟血量应高于脆皮人海但不堆成血牛');

const gPipe = new Game(restore(null));
gPipe.weapons = [0, 1, 0, 1, 0, 1, 0, 0];
gPipe.hp = gPipe.max;
gPipe.heal(500);
assert.equal(gPipe.shield, MAX_SHIELD, '鲜香溢出护盾不得超过 50');
assert.equal(gPipe.tryFreshSweetHeal(1), true);
assert.equal(gPipe.tryFreshSweetHeal(1), false, '鲜+甜回耐心必须吃 4 秒全局冷却');
gPipe.effects.freshSweetCd = 0;
assert.equal(gPipe.tryFreshSweetHeal(1), true);
gPipe.vipCoinBonus = 0.25;
gPipe.fever = 5;
gPipe.passives[15] = 3;
assert.equal(gPipe.inRunCoinBonus(), 0.75);
gPipe.difficulty = 2;
assert.equal(gPipe.scaleCoins(10), 32, '难度金币倍率在局内 +75% 上限之外单独相乘');

const gHp = new Game(restore(null));
gHp.time = 300;
const student = gHp.spawn(1, 0, 0);
const worker = gHp.spawn(0, 0, 0);
assert.ok(student.maxHp / 38 >= 2.3 && student.maxHp / 38 <= 2.7, `5 分钟大学生血量倍率异常 ${student.maxHp}`);
assert.ok(worker.maxHp / 48 >= 2.4 && worker.maxHp / 48 <= 2.8, `5 分钟打工人血量倍率异常 ${worker.maxHp}`);
const gFresh = new Game(restore(null));
assert.equal(gFresh.spawn(1, 0, 0).maxHp, 38);

const gBossEl = new Game(restore(null));
gBossEl.seeded = true;
gBossEl.spawnIn = 999;
gBossEl.time = 299.95;
gBossEl.tick(0.1, 0, 0);
assert.ok(gBossEl.boss);
gBossEl.bossInvuln = 0;
gBossEl.bossSecDmg = gBossEl.boss.maxHp * 0.045;
const bossHpBefore = gBossEl.boss.hp;
gBossEl.hit(gBossEl.boss, 0, 1000);
const dealt = bossHpBefore - gBossEl.boss.hp;
assert.ok(Math.abs(dealt - 220) < 1, `Boss 弹性承伤溢出应按 22% 结算，实际 ${dealt}`);
const elastic = applyBossElastic(1000, gBossEl.boss.maxHp * 0.045, gBossEl.boss.maxHp);
assert.ok(Math.abs(elastic.dmg - 220) < 1);

const gBuff = new Game(restore(null));
gBuff.seeded = true;
gBuff.spawnIn = 999;
gBuff.magnet = 10;
gBuff.cat = 10;
const far = gBuff.effects.spawn(gBuff, 400, 0, 'buff_chili_oil');
gBuff.tick(0.2, 0, 0);
assert.equal(far.life > 0 && far.x === 400, true, '增益不得被磁铁或橘猫吸走');
assert.equal(gBuff.effects.has('buff_chili_oil'), false);
far.x = 40;
gBuff.tick(0.5, 0, 0);
assert.equal(gBuff.effects.has('buff_chili_oil'), true, '走近 pickupRadius * 0.45 才拾取');
const fullChili = gBuff.effects.remain[0];
gBuff.effects.remain[0] = 1;
gBuff.effects.pickup(gBuff, 'buff_chili_oil');
assert.equal(gBuff.effects.remain[0], fullChili, '同类增益刷新持续时间，不叠加');
for (let i = 0; i < 6; i++) gBuff.effects.spawn(gBuff, 80 + i * 30, 40, 'buff_plum_juice');
assert.equal(gBuff.effects.groundCount(gBuff), 2, '地上未拾取增益最多 2 个');

const gBuffPop = new Game(restore(null));
gBuffPop.seeded = true;
gBuffPop.spawnIn = 999;
assert.equal(gBuffPop.effects.tryDrop(gBuffPop, 0, 0, 1, 1), 1);
const popped = gBuffPop.loot.items.find((l) => l.kind === 5 && l.life > 0);
assert.ok(popped && Math.hypot(popped.x, popped.y) >= 96, '增益要弹出尸体，不能落在脚下');
gBuffPop.tick(0.4, 0, 0);
assert.equal(popped.life > 0, true, '弹出拾取圈外后，保护时间内不会被立刻收走');

const gDrop = new Game(restore(null));
gDrop.seeded = true;
gDrop.spawnIn = 999;
gDrop.effects.rolls = [0.1, 0];
const oilBarrel = gDrop.guests.add(8, 0, 0);
oilBarrel.hp = oilBarrel.maxHp = 48;
oilBarrel.r = 26;
gDrop.hit(oilBarrel, 2, 999);
assert.equal(gDrop.loot.items.filter((l) => l.kind === 5).length, 1, '辣油桶 40% 掉 1 个增益');
assert.equal(gDrop.loot.items.find((l) => l.kind === 5).label, 'buff_chili_oil');
const gSuper = new Game(restore(null));
gSuper.seeded = true;
gSuper.spawnIn = 999;
gSuper.effects.rolls = [0];
const superBarrel = gSuper.guests.add(8, 0, 0);
superBarrel.hp = superBarrel.maxHp = 48;
superBarrel.r = 26;
gSuper.detonateBarrel(superBarrel, true);
assert.equal(gSuper.loot.items.filter((l) => l.kind === 5).length, 1, '骑手撞桶超级爆燃固定掉 1 个增益');
assert.ok(gSuper.loot.items.some((l) => l.kind === 1 && l.power >= 30));

const gPity = new Game(restore(null));
gPity.effects.rolls = [...Array(10).fill(0.5), 0, 0];
for (let i = 0; i < 10; i++) gPity.effects.onTrashFed(gPity, 0, 0, 0);
assert.equal(gPity.effects.groundCount(gPity), 0);
assert.ok(gPity.effects.pity > 0.003);
gPity.effects.onTrashFed(gPity, 0, 0, 0);
assert.equal(gPity.effects.groundCount(gPity), 1);
assert.equal(gPity.effects.pity, 0.003);
const pityBeforeCap = gPity.effects.pity;
gPity.effects.rolls = [0];
for (let i = 0; i < 6; i++) gPity.effects.spawn(gPity, i * 20, 80, 'buff_iron_lid');
gPity.effects.onTrashFed(gPity, 0, 0, 1);
assert.equal(gPity.effects.rolls.length, 1, '地上已满时保底继续累积，但不消耗出货骰');
assert.ok(gPity.effects.pity > pityBeforeCap);

// 用真实掉落和走位检查起吸边界，不用等回吸动画结束才判断范围。
{
  const makeRun = (difficulty = 0, chef = 0) => {
    const save = restore(null);
    save.chefs[chef] = true;
    const run = new Game(save, undefined, undefined, undefined, 0, difficulty, chef);
    run.seeded = true;
    run.spawnIn = 999;
    return run;
  };
  for (const [difficulty, radius, other] of [[0, 72, 206], [1, 62, 164], [2, 62, 164]]) {
    const run = makeRun(difficulty);
    const near = run.loot.add(0, radius - 1, 0);
    const far = run.loot.add(0, radius + 20, 0);
    near.power = far.power = 1;
    const items = [1, 2, 4].map(kind => run.loot.add(kind, other - 1, 0));
    const outside = run.loot.add(1, other + 1, 0);
    run.tick(1 / 60);
    assert.equal(near.wait, 1, '进入经验圈应立刻锁定');
    assert.equal(far.wait, 0, '经验球在圈外应留给玩家走位回收');
    assert.ok(items.every(q => q.wait === 1) && !outside.wait, '金币、宝箱和回复道具沿用原范围');
    for (let i = 0; i < 8; i++) run.tick(1 / 60, 1, 0);
    assert.equal(far.wait, 1, '主动靠近后应连续吸取');
  }
  assert.equal(mod.formatPickupLine(MAX_MOD_LEVEL), '经验球范围 +24% · 其他拾取范围 +96%');
  assert.equal(mod.benefits[2], mod.formatPickupLine(1));
  // 满改起步、逐步成型和翔叔极限。保留调料和绝活的完整收益，其他掉落沿用旧半径。
  for (const [difficulty, chef, lv, candy, cart, reach] of [
    [0, 0, 4, 0, false, 80.64],
    [0, 0, 8, 0, false, 89.28],
    [0, 0, 8, 1, true, 120.24],
    [0, 0, 8, 3, true, 146.16],
    [0, 4, 8, 3, true, 182.7],
    [1, 0, 8, 3, true, 125.86],
    [2, 4, 8, 3, true, 157.325],
  ]) {
    const run = makeRun(difficulty, chef);
    run.save.mods[2] = lv;
    run.passives[7] = candy;
    run.hexes[mod.HEX_INDEX[27]] = cart;
    const other = (difficulty ? 164 : 206) * (1 + lv * 0.12 + candy * 0.18 + (cart ? 0.25 : 0)) * (chef === 4 ? 1.25 : 1);
    const xp = run.loot.add(0, reach - 0.1, 0);
    const farXp = run.loot.add(0, reach + 0.1, 0);
    const coin = run.loot.add(1, other - 0.1, 0);
    const farCoin = run.loot.add(1, other + 0.1, 0);
    run.tick(1 / 60);
    assert.ok(xp.wait && !farXp.wait, `检查经验球半径 ${reach}，难度 ${difficulty}，角色 ${chef}`);
    assert.ok(coin.wait && !farCoin.wait, '经验球调优不得改变其他拾取范围');
  }
  // 磁铁只吸当前在场的经验与金币，前后插入顺序不影响结果。
  const burst = makeRun();
  const xpBefore = burst.loot.add(0, 510, 0);
  xpBefore.power = 10;
  burst.loot.add(3, 55, 0);
  const gold = burst.loot.add(1, 540, 0);
  gold.power = 5;
  const second = burst.loot.add(3, 240, 0);
  const chest = burst.loot.add(2, 600, 0);
  burst.tick(1 / 60);
  assert.ok(xpBefore.wait && gold.wait && !second.wait && !chest.wait);
  assert.ok(burst.magnet <= 0, '地面磁铁不能开启持续全屏吸取');
  const later = burst.loot.add(0, 460, 0);
  for (let i = 0; i < 90; i++) burst.tick(1 / 60);
  assert.equal(burst.xp, 14.5);
  assert.equal(burst.coins, 5);
  assert.ok(!later.wait && later.life > 0 && second.life > 0, '后续掉落和下一颗磁铁要留给玩家');

  const flow = makeRun();
  const feed = (kind = 0) => {
    const guest = flow.spawn(kind, 0);
    guest.x = guest.y = 0;
    flow.hit(guest, 0, 99999);
  };
  const magnets = () => flow.loot.items.filter(q => q.kind === 3 && q.life > 0);
  flow.fed = 98;
  feed();
  assert.equal(magnets().length, 0);
  feed();
  assert.equal(magnets().length, 1);
  assert.ok(Math.hypot(magnets()[0].x, magnets()[0].y) >= 120, '近身击杀不能自动触发磁铁');
  flow.fed = 249;
  flow.clock = 15.9;
  feed();
  assert.equal(magnets().length, 1, '高密度击杀也要保留磁铁间隔');
  flow.clock = 16;
  feed();
  assert.equal(magnets().length, 2);
  flow.clock = 40;
  flow.fed = 500;
  feed();
  assert.equal(magnets().length, 2, '普通掉落不能无限囤磁铁');
  feed(6);
  assert.equal(flow.cat, 4, '橘猫应短时助收');
  for (const key of ['magnet', 'cat']) {
    const run = makeRun();
    run[key] = 0.1;
    const unclaimed = run.loot.add(3, 57, 0);
    run.loot.add(0, 550, 0).power = 10;
    for (let i = 0; i < 90; i++) run.tick(1 / 60);
    assert.ok(unclaimed.life > 0 && !unclaimed.wait, '橘猫和全屏技能不能代捡磁铁');
    assert.equal(run.xp, 14.5, '全屏吸取到期后，已锁定的经验球仍应足额入账');
  }
}

// 经验球就近聚合守卫：密集击杀应合并为高面额晶石而非满屏杂乱小点
const gClump = new Game(restore(null));
gClump.seeded = true;
gClump.spawnIn = 999;
for (let k = 0; k < 6; k++) {
  const m = gClump.guests.add(0, 260 + k * 4, 0);
  m.hp = m.maxHp = 10;
  m.r = 18;
  gClump.hit(m, 0, 999);
}
const clumpXp = gClump.loot.items.filter((l) => l.kind === 0 && l.life > 0);
assert.equal(clumpXp.length, 1, '68px 半径内连杀经验球应自动就近聚合为高阶晶石');
assert.equal(clumpXp[0].power, ENEMY_STATS[0][3] * 6, '聚合后总经验值不得缩水');

// 视觉去光条与去虚线段守卫：禁止突兀竖直光柱与战斗虚线
const mainWebSrc = readFileSync('web.ts', 'utf8');
const stylesSrc = readFileSync('web/styles.ts', 'utf8');
assert.ok(!mainWebSrc.includes('setLineDash('), 'web.ts 战斗特效不得使用简陋 setLineDash 虚线');
assert.ok(!mainWebSrc.includes('fillRect(-6, -h, 12, h)'), 'web.ts 不得在掉落物上方绘制突兀竖直光条');
// 后期网页性能守卫：禁战斗 HUD 实时模糊、禁主循环逐帧 strokeText、强制 alpha:false 与离屏飘字缓存
assert.ok(mainWebSrc.includes("getContext('2d', { alpha: false })"), '画布上下文应启用 alpha:false 跳过透明合成');
assert.ok(mainWebSrc.includes('drawPopups(ctx, game.texts.items, getTextSprite,') && !mainWebSrc.slice(mainWebSrc.indexOf('function drawScene(')).includes('ctx.strokeText('), 'drawScene 飘字必须走离屏贴图缓存，不得每帧直接 strokeText');
assert.ok(!/\.pill\{[^}]*backdrop-filter/.test(stylesSrc) && !/\.icon-btn\{[^}]*backdrop-filter/.test(stylesSrc), '战斗常驻 HUD 控件不得使用 backdrop-filter 导致每帧整屏模糊重合成');
// 后期离场食客堆积防爆守卫：密集连杀不得把离场食客堆成数百个或塞进空间网格
const gLeaveCap = new Game(restore(null));
gLeaveCap.seeded = true;
gLeaveCap.spawnIn = 999;
for (let k = 0; k < 60; k++) {
  const m = gLeaveCap.guests.add(0, 200 + (k % 10) * 18, (k >> 3) * 18);
  m.hp = m.maxHp = 10;
  m.r = 18;
  gLeaveCap.hit(m, 0, 999);
}
gLeaveCap.guests.sweep();
const leavingNow = gLeaveCap.guests.items.filter((e) => e.life > 0 && e.leave > 0 && e.kind < 5).length;
assert.ok(leavingNow <= 28, `普通吃饱离场演出同屏应封顶 28 人，当前 ${leavingNow}`);
gLeaveCap.grid.rebuild(gLeaveCap.guests.items);
assert.equal(gLeaveCap.grid.cells.size, 0, 'SpatialGrid 不得把已吃饱离场食客塞进碰撞网格');

assert.ok(!gameSrc.includes('ORDER_OFFERS') && !gameSrc.includes('activeOrder') && !gameSrc.includes('startBanquet'));
assert.ok(!webSrc.includes('id="order-dock"'));

// 23. 项目 Agent 骨架防漂移守卫：确保 AGENTS.md 存在、收录全部核心脚本与文档，且引用的路径与关键锚点未过时
assert.ok(existsSync('AGENTS.md'), '项目骨架导航文档 AGENTS.md 必须存在');
const agentsDoc = readFileSync('AGENTS.md', 'utf8');
for (const requiredPath of [
  ...scriptFiles,
  ...webFiles,
  'build.mjs',
  'tests/run.mjs',
  'tsconfig.json',
  '.github/workflows/ci.yml',
  'WORLDVIEW.md',
  'UI_DESIGN_SPEC.md',
  'ART_PROMPTS.md',
  'PROGRESS.md',
  'EXPANSION_PLAN.md',
  'README.md',
]) {
  assert.ok(agentsDoc.includes(requiredPath), `AGENTS.md 漏登记核心文件 ${requiredPath}，请同步更新项目骨架`);
}
const docPathPat = /`((?:\.[a-zA-Z0-9_-]+\/)?[a-zA-Z0-9_/-]+\.(?:ts|mjs|json|md|yml))`/g;
for (const m of agentsDoc.matchAll(docPathPat)) {
  const rel = m[1];
  if (rel.startsWith('dist/') || rel.includes('*') || rel.includes('{')) continue;
  assert.ok(existsSync(rel), `AGENTS.md 引用的路径已失效: ${rel}，请同步更新项目骨架`);
}
const platformSrc = readFileSync('assets/scripts/platform.ts', 'utf8');
for (const [srcText, symbols, label] of [
  [gameSrc, ['CITY_CHAPTERS', 'HEX_AUGMENTS', 'SYNERGY_INFO', 'SpatialGrid', 'bankRunProgress', 'getDamageReport', 'EffectBus', 'serializeSave', 'BUFF_DROPS', 'stepWeapons'], 'assets/scripts'],
  [polishSrc, ['FxPool', 'SoundEngine', 'NightMarketBGM', 'AUDIO_FILES'], 'assets/scripts/polish.ts'],
  [platformSrc, ['WX_AD_UNIT_IDS', 'requestReward', 'getCapsuleInsets'], 'assets/scripts/platform.ts'],
  [webSrc, ['CHOICE_META', 'SPICE_DELTA_DESC', 'SPICE_MAX_DESC', 'mountWebGame', 'buildReceiptDataUrl', 'drawOffscreenArrows'], 'web.ts'],
]) {
  for (const sym of symbols) {
    assert.ok(srcText.includes(sym), `${label} 中缺失关键符号 ${sym}，请同步核对 AGENTS.md 骨架`);
  }
}

// 25. Phase 2：角色、Lv.3 分支、16 调料、松绑进化，以及攻速/移速/精英血量护栏
assert.equal(CHARACTERS.length, 6);
assert.equal(advancedSpices.length, 8);
assert.equal(clampFireRate(1), 1);
assert.equal(clampFireRate(9), FIRE_RATE_CAP);
assert.equal(clampMoveMul(1), 1);
assert.equal(clampMoveMul(4), MOVE_MUL_CAP);
assert.ok(layeredHpScale(5, 5) > 4.2 && layeredHpScale(5, 5) < 6, '精英 5 分钟应厚于杂兵，但不再涨到二次曲线的 8 倍以上');
assert.ok(layeredHpScale(5, 5) < 1 + 0.45 * 5 + 0.22 * 25);
assert.ok(guardedOpeningHit(16, 8, 8, 0.1, true) < 38, '忱宝面板 +10% 对味首击仍不得秒杀大学生');
const legacyChef = restore(JSON.stringify({ coins: 4 }));
assert.equal(legacyChef.chef, 0);
assert.equal(isCharacterUnlocked(legacyChef, 0), true);
assert.equal(isCharacterUnlocked(legacyChef, 1), true);
assert.equal(isCharacterUnlocked(legacyChef, 2), false);
const veteran = restore(JSON.stringify({ version: 2, totalFed: 300, wins: 1, bestCoins: 350, book: ['dish_skewer', 'dish_hotpot'] }));
assert.equal(isCharacterUnlocked(veteran, 2), true, '累计喂饱 300 应解锁郭帅');
assert.equal(isCharacterUnlocked(veteran, 3), true, '通关应解锁万顺');
assert.equal(isCharacterUnlocked(veteran, 4), true, '两道招牌应解锁翔叔');
assert.equal(isCharacterUnlocked(veteran, 5), true, '单局 350 金币应解锁橘猫老板');
const roundChef = restore(serializeSave(veteran));
assert.deepEqual(roundChef.chefs, veteran.chefs);
assert.equal(roundChef.bestCoins, 350);
assert.ok(!advancedSpiceTotal(0, 1).includes(advancedSpiceTotal(0, 3).split('\n').pop()), '进阶调料未满级不得提前写出满级效果');
for (const city of CITY_CHAPTERS) for (let w = 0; w < WEAPON_COUNT; w++) {
  for (const branch of [1, 2]) {
    const d5 = simDps(w, 5, false, branch, city.id);
    const d6 = simDps(w, 6, false, branch, city.id);
    assert.ok(d6 > d5 * 1.15, `${city.id} 武器 ${w} 分支 ${branch} 进化倒挂: Lv.5=${Math.round(d5)} Lv.6=${Math.round(d6)}`);
  }
}
const gBranch = new Game(restore(null));
gBranch.weapons[0] = 2;
gBranch.level = 3;
gBranch.xp = gBranch.need;
gBranch.offer();
assert.ok(gBranch.choices.includes(41) && gBranch.choices.includes(42), 'Lv.2 主菜应在同一窗口给出秘方 A/B');
gBranch.choose(42);
assert.equal(gBranch.weapons[0], 3);
assert.equal(gBranch.weaponBranch[0], 2);
const gLoose = new Game(restore(null));
gLoose.weapons = [5, 0, 1, 0, 0, 0, 0, 0];
gLoose.xp = gLoose.need;
gLoose.offer();
assert.ok(gLoose.choices.includes(16), '重辣羁绊 ≥ 2 且无对应调料时，烤串仍应能进化');
const gStinky = new Game(restore(null));
gStinky.weapons = [1, 0, 1, 0, 0, 0, 5, 0];
gStinky.xp = gStinky.need;
gStinky.offer();
assert.ok(gStinky.choices.includes(22), '臭豆腐可借重辣羁绊 ≥ 2 进化');
const gSweet = new Game(restore(null));
gSweet.weapons = [0, 0, 0, 0, 1, 0, 0, 5];
gSweet.xp = gSweet.need;
gSweet.offer();
assert.ok(gSweet.choices.includes(23), '糖画可借街头绝活 ≥ 2 进化');
const tieSave = restore(JSON.stringify({ wins: 1 }));
const gTie = new Game(tieSave, () => {}, () => {}, () => {}, 0, 0, 3);
assert.equal(gTie.characterId, 3);
assert.equal(gTie.weaponSlotMax, 2);
gTie.weapons = [1, 1, 0, 0, 0, 0, 0, 0];
for (let round = 0; round < 8; round++) {
  gTie.choices = [];
  gTie.xp = gTie.need;
  gTie.level = 3;
  gTie.offer();
  for (const cid of gTie.choices) {
    if (cid < 8) assert.ok(cid < 2, '万顺主菜槽只有 2 格，不应再发第三道新主菜');
  }
}
const jiaoSave = restore(null);
const gJiao = new Game(jiaoSave, () => {}, () => {}, () => {}, 0, 0, 1);
gJiao.seeded = true;
const jiaoBarrel = gJiao.guests.add(8, 80, 0);
jiaoBarrel.hp = jiaoBarrel.maxHp = 48;
jiaoBarrel.r = 26;
gJiao.grid.rebuild(gJiao.guests.items);
gJiao.cool[0] = 2;
gJiao.dash(1, 0);
assert.equal(gJiao.perfectCount, 1);
assert.equal(gJiao.perfectBuff, 0, '忱宝完美闪避只返还主动技冷却，不享受土哥的攻速爆发');
assert.equal(gJiao.cool[0], 2, '忱宝完美闪避不应砍武器冷却');
const catSave = restore(JSON.stringify({ version: 2, bestCoins: 350 }));
const gCat = new Game(catSave, () => {}, () => {}, () => {}, 0, 2, 5);
gCat.vipCoinBonus = 0.25;
gCat.fever = 1;
gCat.passives[15] = 2;
assert.equal(gCat.inRunCoinBonus(), 0.75, '橘猫金币加成必须吃进 +75% 上限');
assert.equal(gCat.scaleCoins(10), 32);
function openingHit(characterId, weapon) {
  const meta = restore(JSON.stringify({ mods: [8, 8, 8, 8, 8, 8], book: Array(8).fill(true), wins: 1 }));
  const gOne = new Game(meta, () => {}, () => {}, () => {}, weapon, 0, characterId);
  gOne.seeded = true;
  gOne.spawnIn = 999;
  const mob = gOne.spawn(1, 0, 0);
  mob.x = weapon === 1 ? 92 : 110;
  mob.y = 0;
  let dealt = 0;
  for (let s = 0; s < 40; s++) {
    mob.x = weapon === 1 ? 92 : 110;
    mob.y = 0;
    mob.wait = 999;
    const before = mob.hp;
    gOne.tick(0.05, 0, 0);
    if (mob.hp < before) {
      dealt = before - mob.hp;
      break;
    }
  }
  return dealt;
}
for (const chefId of [1, 3]) {
  const dealt = openingHit(chefId, 0);
  assert.ok(dealt > 0 && dealt < 38, `角色 ${chefId} 满改 Lv.1 首击 ${Math.round(dealt)} 不得秒杀大学生`);
}
const afuSave = restore(JSON.stringify({ totalFed: 300 }));
const gAfu = new Game(afuSave, () => {}, () => {}, () => {}, 1, 0, 2);
for (let s = 0; s < 3600; s++) {
  if (gAfu.choices.length) gAfu.choose(gAfu.choices[0]);
  gAfu.tick(0.05, 0, 0);
  if (gAfu.result) break;
}
assert.ok(gAfu.time >= 15, `郭帅开局 15 秒内不应暴毙 (${gAfu.time.toFixed(1)}s)`);
assert.ok(gAfu.result === '忙不过来' && gAfu.time <= 180, `郭帅站桩不得靠护盾活过 180 秒 (${gAfu.time.toFixed(1)}s)`);
assert.ok(webSrc.includes('id="btn-chef-pick"') && webSrc.includes('id="chef-picker-grid"'), '首页应有摊主选择入口');

// 26. Phase 3：41 张海克斯（14 银 / 14 金 / 13 彩）、稀缺金铲铲概率、结构化三槽发牌、零金币/单武器锁
assert.equal(HEX_AUGMENTS.length, 41);
const tierCount = { silver: 0, gold: 0, prism: 0 };
for (const hex of HEX_AUGMENTS) {
  tierCount[hex.tier]++;
  assert.ok(!hex.desc.includes('金币'), `海克斯「${hex.name}」不得干涉局外经济/金币成长`);
  assert.ok(!('requireWeapon' in hex), `海克斯「${hex.name}」不得绑定单一主菜`);
  for (const part of hex.desc.split(' · ')) {
    const units = [...part].reduce((w, ch) => w + (/[\u4e00-\u9fff]/.test(ch) ? 1 : 0.52), 0);
    assert.ok(units <= 7.8, `海克斯「${hex.name}」单行文案「${part}」过长 (${units.toFixed(1)} 宽字)，手机竖屏三列卡面会折出孤字，请精简至 7.5 宽字以内`);
  }
}
assert.deepEqual(tierCount, { silver: 14, gold: 14, prism: 13 }, '海克斯卡池必须严格保持 14 银 / 14 金 / 13 彩');
assert.equal(HEX_AUGMENTS.filter((h) => h.gamble).length, 4);
assert.equal(rollHexTier(2, 0), 'silver');
assert.equal(rollHexTier(2, 0.76), 'gold');
assert.equal(rollHexTier(2, 0.96), 'prism');
assert.equal(rollHexTier(7, 0.3), 'silver');
assert.equal(rollHexTier(7, 0.5), 'gold');
assert.equal(rollHexTier(7, 0.92), 'prism');
assert.equal(rollHexTier(12, 0), 'gold', 'Lv.12 后期海克斯专场保底黄金不发白银');
assert.equal(rollHexTier(12, 0.8), 'prism');
assert.equal(promoteHexTier('silver', 0.04, false), 'gold');
assert.equal(promoteHexTier('gold', 0.04, false), 'prism');
assert.equal(promoteHexTier('silver', 0.04, true), 'silver');
assert.equal(promoteHexTier('prism', 0), 'prism');
assert.equal(pairReaction('spicy', 'stinky'), 'nuke');
assert.equal(pairReaction('fresh', 'sweet'), 'relief');
assert.equal(pairReaction('spicy', 'spicy'), '');

const freshHex = restore(null);
const skewerCtx = {
  exclude: [],
  owned: Array(HEX_AUGMENTS.length).fill(false),
  tags: new Set(['spicy', 'street']),
  tastes: new Set(['spicy']),
  weapons: [1, 0, 0, 0, 0, 0, 0, 0],
  passives: Array(16).fill(0),
  characterId: 0,
  mechOpen: mechanismHexesOpen(freshHex, 0),
  gambleOpen: gambleHexesOpen(freshHex),
};
assert.equal(skewerCtx.mechOpen, false);
assert.equal(skewerCtx.gambleOpen, false);
const silverOffer = assembleHexOffer(skewerCtx, 'silver', () => 0);
assert.equal(silverOffer.length, 3);
for (const id of silverOffer) {
  const hex = HEX_AUGMENTS.find((h) => h.id === id);
  assert.equal(hex.tier, 'silver');
  assert.ok(!hex.requireReaction, '未触发味觉反应且单口味时不应出现反应类绝活');
  assert.equal(hex.gamble, undefined);
}
// 结构化三槽应尽量跨轴出牌，避免三张卡同轴纯比白值
const goldAxes = new Set(assembleHexOffer(skewerCtx, 'gold', () => 0).map((id) => HEX_AUGMENTS.find((h) => h.id === id)?.axis));
assert.ok(goldAxes.size >= 2, '黄金专场三槽结构化发牌应覆盖不同构筑轴');
// 新号仅装备蒸笼摇出三棱彩也必须凑满 3 张纯棱彩，不混黄金卡
const steamerOnlyCtx = {
  exclude: [],
  owned: Array(HEX_AUGMENTS.length).fill(false),
  tags: new Set(['fresh']),
  tastes: new Set(['fresh']),
  weapons: [0, 1, 0, 0, 0, 0, 0, 0],
  passives: Array(16).fill(0),
  characterId: 0,
  mechOpen: false,
  gambleOpen: false,
};
const prismOffer = assembleHexOffer(steamerOnlyCtx, 'prism', () => 0);
assert.equal(prismOffer.length, 3);
assert.ok(prismOffer.every((id) => HEX_AUGMENTS.find((h) => h.id === id)?.tier === 'prism'), '新号蒸笼开局摇棱彩应保底三棱彩');
assert.ok(eligibleHexes(skewerCtx, 'gold').length >= 8, '新号开局黄金有效池应足够饱满（>=8张），避免重随复读');
const gHex = new Game(restore(null));
gHex.level = 1;
gHex.xp = gHex.need;
gHex.offer();
assert.equal(gHex.level, 2);
assert.equal(gHex.hexRound, true);
assert.equal(gHex.choices.length, 3);
for (const id of gHex.choices) {
  const hex = HEX_AUGMENTS.find((h) => h.id === id);
  assert.ok(hex, `海克斯专场不应混入普通升级卡 ${id}`);
  assert.ok(!hex.requireReaction);
  assert.ok(!hex.gamble);
}

// 验证新核心棱彩机制：多加一口灶(98)、秘方全开(99)、满汉全席(100)、食神分身(101)、猛火颠锅大师(102)、百味炼丹炉(103)、空投补给专线(104)
const gRule = new Game(restore(null));
gRule.choices = [98];
gRule.choose(98);
assert.equal(gRule.weaponSlotMax, 5, '多加一口灶应将常规主菜槽上限提升至 5');
assert.equal(gRule.freeDishRound, true, '多加一口灶选完应立即触发免费添菜轮');
gRule.choices = [];
gRule.freeDishRound = false;
gRule.weapons[0] = 3;
gRule.weaponBranch[0] = 1;
gRule.choices = [99];
gRule.choose(99);
assert.equal(gRule.hasBranch(0, 1) && gRule.hasBranch(0, 2), true, '秘方全开应让 Lv.3+ 主菜同时激活双秘方分支');
gRule.weapons[0] = 4;
gRule.passives[0] = 1;
gRule.choices = [100];
gRule.choose(100);
gRule.xp = gRule.need;
gRule.offer();
assert.ok(gRule.choices.includes(16), '满汉全席应让 Lv.4 主菜提前满足超武进化条件');
gRule.choices = [102];
gRule.choose(102);
assert.ok(gRule.dashMaxCd <= 2.41 && gRule.dashMaxCd >= 1.2, `猛火颠锅大师应显著缩减主动冷却且保底 1.2s (${gRule.dashMaxCd})`);
const gAlch = new Game(restore(null));
gAlch.choices = [103];
gAlch.choose(103);
const alchMob = gAlch.spawn(0, 0, 0);
alchMob.x = 100;
alchMob.y = 0;
alchMob.hp = alchMob.maxHp = 9999;
gAlch.hit(alchMob, 0, 10); // 同为辣味的烤串(0)与烤冷面(4)
gAlch.hit(alchMob, 4, 10);
assert.equal(gAlch.reactions, 1, '百味炼丹炉应允许任意两把不同主菜触发随机味觉反应');
const gAir = new Game(restore(null));
gAir.choices = [104];
gAir.choose(104);
gAir.effects.pickup(gAir, 'buff_chili_oil');
const durBefore = gAir.effects.remain[0];
gAir.effects.pickup(gAir, 'buff_iron_lid');
assert.ok(gAir.effects.remain[0] > durBefore, '空投补给专线拾取任意增益应延长已激活增益时长');
// 跨局棱彩反连抽存档往返校验
gAir.finish('夜市销冠');
assert.ok(gAir.save.lastPrisms.includes(104), '结算应记录本局棱彩供下局微降权');
assert.deepEqual(restore(serializeSave(gAir.save)).lastPrisms, gAir.save.lastPrisms, 'lastPrisms 应正确随 v2 存档持久化');

// 逐等级测实际命中，不用卡面或弹丸标记代替伤害结算。
for (let w = 0; w < WEAPON_COUNT; w++) {
  for (const lv of [1, 3, 6]) {
    const volley = (mul) => {
      const g = new Game(restore(null), undefined, undefined, undefined, w);
      g.weapons[w] = lv;
      g.cool.fill(100);
      g.orbit = () => {};
      const enemy = g.spawn(0);
      enemy.x = 22; enemy.y = 0;
      enemy.hp = enemy.maxHp = 100000;
      g.grid.rebuild(g.guests.items);
      const hits = [];
      g.hit = (target, dish, base) => { if (target === enemy && dish === w) hits.push(base); };
      mod.fireBonusWeaponVolley(g, g.player, mul);
      g.attack(1 / 30);
      return hits;
    };
    const full = volley(1);
    assert.ok(full.length > 0, '齐射必须能命中近处目标');
    assert.deepEqual(volley(0.5), full.map(n => n / 2), '食神分身各等级主菜都应只造成半威伤害');
  }
}
{
  const g = new Game(restore(null));
  g.choices = [74]; g.choose(74);
  const e = g.spawn(0);
  e.hp = e.maxHp = 1000;
  g.applyFragile(e, 2, 0.15);
  g.hit(e, 0, 100);
  assert.equal(e.hp, 875, '冰镇破防只叠加一次 10% 易伤');
  g.applyFragile(e, 2, 0.6);
  g.hit(e, 0, 100);
  assert.equal(e.hp, 710, '易伤合计不得突破 65% 上限');
}
assert.deepEqual(mod.HEX_ROUND_LEVELS, [2, 7, 12]);
for (const lv of [7, 12]) for (const [roll, count] of [[0.2, 1], [0.9, 2], [0.99, 3]]) {
  const g = new Game(restore(null));
  g.weapons[0] = 5; g.passives[0] = 1;
  g.level = lv - 1; g.xp = g.need; g.offer();
  assert.ok(g.choices.includes(16));
  assert.ok(!g.hexRound);
  const original = Math.random;
  try {
    Math.random = () => { Math.random = original; return roll; };
    g.boxes = 1; g.choose(16);
  } finally {
    Math.random = original;
  }
  assert.equal(g.giftCount, count);
  assert.ok(g.chest && !g.hexRound);
  const shown = g.choices.filter(id => mod.HEX_INDEX[id] !== undefined);
  assert.equal(shown.length, 1);
  assert.deepEqual([...g.seenHexes], shown, '只给实际展示过的宝箱卡降权');
  g.choose(shown[0]);
  if (g.freeDishRound) g.choose(g.choices[0]);
  for (let n = 2; n <= count; n++) {
    assert.ok(g.chest && g.giftIndex === n && !g.hexRound);
    g.choose(g.choices.find(id => id !== 98));
  }
  assert.equal(g.choices.length, 0);
  g.xp = g.need; g.offer();
  assert.ok(g.hexRound && g.level === lv + 1, '进化和宝箱不能吞专场');
  if (lv === 12) assert.notEqual(g.hexTier, 'silver');
  assert.ok(g.reroll());
  const next = g.choices.find(id => id !== 98);
  g.choose(next); g.xp = g.need; g.offer();
  assert.equal(g.hexRound, false, '换牌不能重复发专场');
}
{
  const only = w => new Game(restore(null), undefined, undefined, undefined, w).hexContext();
  const fit = (w, id) => mod.hexAffinity(HEX_AUGMENTS[mod.HEX_INDEX[id]], only(w));
  assert.equal(fit(0, 73), 0);
  assert.equal(fit(5, 71), 0);
  assert.ok(fit(2, 73) >= 2);
  assert.ok(!eligibleHexes(only(6)).some(h => h.id === 33 || h.id === 37));
  const ctx = { ...only(0), gambleOpen: true };
  const pool = eligibleHexes(ctx, 'prism');
  const drawn = new Set(pool.map((_, i) => mod.chestHex(ctx, 'prism', () => 10 * i)));
  assert.deepEqual(drawn, new Set(pool.map(h => h.id)), '所有符合条件的棱彩均能从宝箱出现');
}
{
  const shield = new Game(restore(null));
  shield.hexes[mod.HEX_INDEX[79]] = true;
  assert.equal(shield.sweetShieldCd, 12);
  for (const [before, after] of [[0, 8], [4, 8], [8, 8], [25, 25]]) {
    shield.shield = before;
    shield.sweetShieldCd = 0.05;
    shield.tick(0.05);
    assert.equal(shield.shield, after, '鲜甜护体只补缺口，不能堆盾或截断其他来源的护盾');
    assert.equal(shield.sweetShieldCd, 12);
  }

  const pot = new Game(restore(null));
  pot.hexes[mod.HEX_INDEX[83]] = true;
  assert.equal(pot.glassCd, 10);
  for (const [hp, guard, left, remaining] of [[100, 0, 98, 0], [10, 5, 10, 3], [2, 1, 1, 0], [1, 1, 1, 0], [1, 0, 1, 0]]) {
    pot.hp = hp; pot.shield = guard; pot.glassCd = 0.05;
    pot.tick(0.05);
    assert.deepEqual([pot.hp, pot.shield], [left, remaining], '空锅赌徒优先扣盾，不能扣掉最后一点耐心');
    assert.equal(pot.glassCd, 10);
    assert.ok(!pot.result && !pot.pendingRevive);
  }
  pot.damagePlayer(1);
  assert.ok(pot.result || pot.pendingRevive, '保留最后一点耐心仅限赌注，敌人照常造成伤害');

  for (const [id, guard, expected] of [[79, 0, 100], [79, 1, 118], [83, 0, 155]]) {
    const g = new Game(restore(null));
    g.hexes[mod.HEX_INDEX[id]] = true;
    g.shield = guard;
    const mob = g.spawn(0);
    mob.hp = 500;
    g.hit(mob, 0, 100);
    assert.equal(500 - mob.hp, expected, '有盾增伤与赌徒的全菜投喂必须符合卡面');
  }
}
for (const difficulty of [0, 1, 2]) {
  const g = new Game(restore(null), undefined, undefined, undefined, 0, difficulty);
  const boss = g.spawn(7);
  const pressure = mod.BOSS_PRESSURE[difficulty];
  assert.ok(pressure.lightSpeed < (difficulty ? 215 : 232) * 0.92, '基础移速最慢的摊主也要能走出聚光灯');
  g.bossBulletCd = 0;
  g.tick(0.01);
  assert.equal(g.enemyBullets.length, difficulty ? 5 : 3, '普通第一阶段保留三发差评');
  assert.equal(g.bossBulletCd, pressure.volley);
  g.enemyBullets.length = 0;
  boss.hp = boss.maxHp * 0.49;
  g.bossBulletCd = 0;
  g.tick(0.01);
  assert.equal(g.enemyBullets.length, 5, '半血后展开五发差评');
  assert.ok(g.enemyBullets.every(b => b.dmg === pressure.bullet));
  assert.equal(g.bossBulletCd, pressure.volley - 1);
  g.stepCamera(2);
  if (!difficulty) {
    assert.equal(g.cameraShot, undefined, '普通难度不能出现定点追拍');
    continue;
  }
  const shot = g.cameraShot;
  assert.ok(shot.delay >= 1 && shot.r < 215 * 0.92 * shot.delay, '最低基础移速应能走出预警圈');
  g.stepCamera(shot.delay - 0.1);
  assert.equal(g.hp, g.max);
  g.stepCamera(0.11);
  assert.equal(g.hp, g.max - mod.CAMERA_ATTACKS[difficulty].damage);
  assert.equal(g.cameraShot, undefined);
  // 单独复测定点快门；完整轮换与两种新招分别覆盖。
  g.cameraTurn = 0;
  g.stepCamera(5);
  boss.x = g.player.x; boss.y = g.player.y;
  g.player.x += 200;
  const hp = g.hp;
  g.stepCamera(1.5);
  assert.equal(g.hp, hp);
  assert.ok(boss.fragile > 0 && boss.fragileMul === 0.35);
  g.cameraTurn = 0;
  g.stepCamera(5);
  g.dashInvuln = 0.2;
  g.stepCamera(1.5);
  assert.equal(g.hp, hp, '颠勺无敌可抵挡拍摄');
}

for (const difficulty of [1, 2]) {
  const cfg = mod.CAMERA_MOVES[difficulty];
  const make = first => {
    const g = new Game(restore(null), undefined, undefined, undefined, 0, difficulty);
    const boss = g.spawn(7);
    boss.x = -200; boss.y = 0;
    g.firstCombo = first;
    g.cameraTurn = 1;
    g.stepCamera(2);
    return g;
  };
  const burst = make('burst');
  for (let i = 0; i < 3; i++) {
    const shot = burst.cameraShot;
    assert.equal(shot.mode, 'burst');
    assert.equal(shot.index, i + 1);
    assert.equal(shot.r, cfg.burstRadii[i]);
    assert.ok(shot.r < 215 * 0.92 * shot.delay, '最慢摊主也能走出连拍');
    assert.equal(shot.x, burst.player.x, '每次重新锁定当前位置');
    burst.player.x += 160;
    burst.stepCamera(shot.delay);
    assert.equal(burst.hp, burst.max);
  }
  assert.ok(!burst.cameraShot && burst.boss.wait > 0 && burst.boss.dash <= 0, '三连拍后停顿，不出现假冲锋');
  burst.boss.wait = 0;
  burst.stepCamera(5);
  assert.equal(burst.cameraShot.mode, difficulty === 1 ? 'spot' : 'sweep');

  const sweep = make('sweep');
  const beam = sweep.cameraShot;
  assert.equal(beam.mode, 'sweep');
  sweep.stepCamera(beam.delay);
  assert.equal(sweep.hp, sweep.max, '扫拍预警底色不扣耐心');
  sweep.stepCamera(beam.duration * 0.6);
  assert.equal(sweep.hp, sweep.max - mod.CAMERA_ATTACKS[difficulty].damage, '低帧率跨过亮线也应正确结算');
  sweep.stepCamera(beam.duration * 0.41);
  assert.equal(sweep.hp, sweep.max - mod.CAMERA_ATTACKS[difficulty].damage, '同一次扫拍最多命中一次');
  assert.equal(sweep.cameraShot, undefined);
  sweep.boss.wait = 0;
  sweep.stepCamera(5);
  assert.equal(sweep.cameraShot.mode, difficulty === 1 ? 'spot' : 'burst');
  const flank = make('sweep');
  flank.player.x = -350;
  flank.stepCamera(5);
  assert.equal(flank.hp, flank.max);
  assert.equal(flank.boss.fragileMul, 0.35, '绕后应让博主易伤');
  const slip = make('sweep');
  slip.stepCamera(cfg.windup + cfg.sweepTime * 0.4);
  slip.dashInvuln = 0.2;
  slip.stepCamera(cfg.sweepTime * 0.12);
  slip.dashInvuln = 0;
  slip.stepCamera(cfg.sweepTime * 0.5);
  assert.equal(slip.hp, slip.max, '穿过镜头后不可补扣耐心');
  const charging = make('sweep');
  charging.cameraShot = undefined; charging.cameraTurn = 1;
  charging.boss.dash = 0.7;
  charging.stepCamera(5);
  assert.equal(charging.cameraShot, undefined, '冲锋期间不能架机扫拍');

  for (const shape of ['arc', 'flank']) {
    const g = new Game(restore(null), undefined, undefined, undefined, 0, difficulty);
    g.waveShape = shape;
    for (const count of [14, 18, 22]) {
      g.guests.items.length = 0;
      g.lateWave(count, 100, count === 22);
      assert.equal(g.guests.items.length, count);
      assert.equal(g.guests.items.filter(e => e.kind === 0).length, count === 22 ? 11 : 0);
    }
  }
}

const tasted = restore(null);
tasted.tasteReactions = 1;
assert.equal(mechanismHexesOpen(tasted), true);
const cleared = restore(JSON.stringify({ wins: 1, clears: [true] }));
assert.equal(gambleHexesOpen(cleared), true);
assert.equal(isAdvancedSpiceUnlocked(restore(null), 4), false);
assert.equal(isAdvancedSpiceUnlocked(restore(JSON.stringify({ buffPicked: 5 })), 4), true);
assert.equal(isAdvancedSpiceUnlocked(restore(JSON.stringify({ tasteReactions: 15 })), 2), true);
assert.ok(nextRunHook(restore(null), []).includes('牛油火锅'));

const gBan = new Game(restore(JSON.stringify({ clears: [true], bans: [0] })));
gBan.level = 3;
gBan.xp = gBan.need;
gBan.offer();
assert.ok(!gBan.choices.includes(0), '禁选的主菜不应出现在升级卡里');

const gSpice = new Game(restore(JSON.stringify({ buffPicked: 5 })));
gSpice.weapons = [6, 6, 6, 6, 0, 0, 0, 0];
gSpice.passives = [3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
gSpice.level = 3;
gSpice.xp = gSpice.need;
gSpice.offer();
assert.ok(gSpice.choices.includes(64), '拾满 5 个增益后应能抽到快手铁板油');

const gLockSpice = new Game(restore(null));
gLockSpice.weapons = [6, 6, 6, 6, 0, 0, 0, 0];
gLockSpice.passives = [3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
gLockSpice.level = 3;
gLockSpice.xp = gLockSpice.need;
gLockSpice.offer();
assert.ok(!gLockSpice.choices.includes(64));

const gReact = new Game(restore(null));
const reactor = gReact.spawn(0, 0, 0);
reactor.x = 80;
reactor.y = 0;
reactor.hp = reactor.maxHp = 200;
gReact.hit(reactor, 0, 8);
gReact.hit(reactor, 1, 8);
assert.equal(gReact.reactions, 1);
assert.ok(reactor.slow >= 2.5, '辣加鲜应留下滚烫蒸汽减速');
const sweetTooth = gReact.spawn(1, 0, 0);
sweetTooth.hp = sweetTooth.maxHp = 200;
gReact.hit(sweetTooth, 7, 8);
gReact.hit(sweetTooth, 1, 8);
assert.equal(gReact.reliefCount, 1, '第一次解腻只计数，满 2 次才回复耐心');
const west = gReact.spawn(0, 0, 0);
west.x = -160;
west.y = 0;
west.hp = west.maxHp = 200;
gReact.hit(west, 0, 8);
gReact.hit(west, 1, 8);
assert.ok(west.kbx < 0, '蒸汽应把被打中的食客推离摊主，而不是朝正东');
const elite = gReact.spawn(5, 0, 0);
elite.hp = elite.maxHp = 99999;
gReact.hit(elite, 7, 8);
gReact.hit(elite, 0, 8);
assert.ok(elite.fire <= 0, '精英不该被焦糖爆燃辣得到处跑');
const runner = gReact.spawn(0, 0, 0);
runner.hp = runner.maxHp = 99999;
gReact.hit(runner, 7, 8);
gReact.hit(runner, 0, 8);
assert.ok(runner.fire > 1, '普通食客仍会焦糖爆燃乱窜');

const gQueue = new Game(restore(null));
gQueue.seeded = true;
gQueue.spawnIn = 999;
gQueue.player.x = 420;
gQueue.player.y = 120;
gQueue.time = 134.95;
gQueue.tick(0.1, 0, 0);
const queued = gQueue.guests.items.filter((e) => e.mark === 1 && e.life > 0);
assert.equal(queued.length, 12);
assert.equal(queued[0].angle, queued[5].angle);
assert.ok(gQueue.notice.includes('排队长龙'));
gQueue.spawnIn = 999;
gQueue.weapons = [0, 0, 0, 0, 0, 0, 0, 0];
gQueue.tick(0.4, 0, 0);
const spread = Math.max(...queued.map((e) => e.x)) - Math.min(...queued.map((e) => e.x));
assert.ok(spread > 250, '排队长龙不应被广场边界吸成一堆');
// 站在广场右侧也能迎面遇到排队长龙横穿视野
for (let step = 0; step < 30; step++) gQueue.tick(0.1, 0, 0);
assert.ok(queued.some((e) => e.life > 0 && Math.hypot(e.x - gQueue.player.x, e.y - gQueue.player.y) < 300), '排队长龙应真正穿过玩家视野');
const stray = queued[0];
stray.age = 5;
stray.angle = Math.PI;
stray.fire = 1.6;
stray.hp = 99999;
stray.x = -ARENA_HALF_W;
stray.y = 40;
for (let step = 0; step < 16; step++) gQueue.tick(0.2, 0, 0);
assert.equal(stray.life, 0, '改向后的排队食客离开地图后应销毁');

const gReview = new Game(restore(null));
gReview.seeded = true;
gReview.spawnIn = 999;
gReview.time = 224.95;
gReview.tick(0.1, 0, 0);
const reviewers = gReview.guests.items.filter((e) => e.mark >= 2 && e.life > 0);
assert.equal(reviewers.length, 3);
const glutHp = Math.round(ENEMY_STATS[5][0] * layeredHpScale(gReview.time / 60, 5));
assert.equal(reviewers[0].hp, Math.max(40, Math.round(glutHp * 0.35)));
for (const reviewer of reviewers) gReview.hit(reviewer, 0, 99999);
assert.equal(gReview.reviewLeft, 0);
assert.ok(gReview.loot.items.some((l) => l.kind === 3 && l.life > 0), '评审团全灭应掉一颗磁铁');
const rain = gReview.loot.items.filter((l) => l.kind === 1).reduce((sum, l) => sum + l.power, 0);
assert.ok(rain >= 25, '评审团金币雨基础值应到 25');

const gGold = new Game(restore(null));
gGold.seeded = true;
gGold.spawnIn = 999;
gGold.time = 179.95;
gGold.tick(0.1, 0, 0);
assert.equal(gGold.goldenHour, true);
assert.ok(gGold.notice.includes('夜市黄金档'));
assert.equal(gGold.effects.dropMul(gGold), 1.5);
for (const q of gGold.loot.items) q.life = 0;
gGold.loot.sweep();
gGold.level = 40;
gGold.xp = 0;
gGold.choices = [];
const orb = gGold.loot.add(0, gGold.player.x, gGold.player.y);
orb.power = 100;
orb.wait = 1;
orb.pullDelay = 0;
gGold.tick(0.05, 0, 0);
assert.equal(gGold.xp, 135, '黄金档经验应为 1.35 倍');

const plain = new Game(restore(null));
plain.seeded = true;
plain.spawnIn = 999;
plain.weapons = [0, 0, 0, 0, 0, 0, 0, 0];
const burner = plain.spawn(0, 0, 0);
burner.x = 0;
burner.y = 0;
burner.fire = 1.5;
burner.hp = 500;
const nudged = plain.spawn(0, 0, 0);
nudged.x = 16;
nudged.y = 0;
nudged.hp = 500;
plain.tick(0.05, 0, 0);
const plainKnock = Math.hypot(nudged.kbx, nudged.kby);
const caramel = new Game(restore(null));
caramel.seeded = true;
caramel.spawnIn = 999;
caramel.weapons = [0, 0, 0, 0, 0, 0, 0, 0];
caramel.hexes[HEX_AUGMENTS.findIndex((h) => h.id === 78)] = true;
const burner2 = caramel.spawn(0, 0, 0);
burner2.x = 0;
burner2.y = 0;
burner2.fire = 1.5;
burner2.hp = 500;
const shoved = caramel.spawn(0, 0, 0);
shoved.x = 16;
shoved.y = 0;
shoved.hp = 500;
caramel.tick(0.05, 0, 0);
assert.ok(Math.hypot(shoved.kbx, shoved.kby) > plainKnock + 40, '焦糖助燃的撞飞应明显远于默认');

let quietPersists = 0;
const quietSave = restore(null);
const quiet = new Game(quietSave, () => {}, () => { quietPersists++; });
quiet.reactions = 2;
quiet.buffPicked = 1;
quiet.bankRunProgress();
assert.equal(quietPersists, 1, '没有金币的中途退出也要落盘味觉和增益计数');
assert.equal(quietSave.tasteReactions, 2);
assert.equal(quietSave.buffPicked, 1);

const gStamp = new Game(restore(null));
gStamp.finish('夜市销冠');
assert.ok(gStamp.save.stamps.includes('chef_zhang@hangzhou'));
assert.equal(gStamp.save.chefs[3], true);
assert.ok(gStamp.hookLine.includes('万顺'));
const again = new Game(gStamp.save, () => {}, () => {}, () => {}, 0, 0, 1);
again.finish('夜市销冠');
assert.ok(again.hookLine.includes('西湖已真香'));
assert.equal(again.save.stamps.length, 2);
assert.equal(gStamp.firstClearTag, '首通普通 · 已解锁进阶和武汉站');
assert.equal(again.firstClearTag, '', '重复通关不应提示新解锁');
for (const [difficulty, label] of [[1, '首通进阶 · 已解锁地狱'], [2, '首通地狱档']]) {
  const g = new Game(gStamp.save, undefined, undefined, undefined, 0, difficulty);
  assert.ok(mod.isDifficultyUnlocked(g.save, difficulty));
  g.finish('夜市销冠');
  assert.equal(g.firstClearTag, label);
}

// 武汉分城进度、旧档解锁、分档通关奖和加单。
{
  const { selectCity, isCityUnlocked, refreshDay, WUHAN_ORDER } = mod;
  const locked = restore(JSON.stringify({ cityId: 'wuhan', stamps: ['chef_fake@hangzhou', 'chef_cat@wuhan'], wuhanClears: [true] }));
  assert.equal(locked.cityId, 'hangzhou');
  assert.equal(selectCity(locked, 'wuhan'), false);
  const forged = new Game({ ...locked, cityId: 'wuhan' });
  assert.equal(forged.cityId, 'hangzhou');
  assert.equal(forged.marketMap, undefined);
  assert.ok(!locked.wuhanClears.some(Boolean) && !locked.stamps.length);
  new Game(locked).finish('提前打烊');
  assert.equal(isCityUnlocked(locked, 'wuhan'), false);
  for (const legacy of [{wins: 2}, {clears: [true]}, {version: 2, clears: ['diff_trial']}, {stamps: ['chef_cat@hangzhou']}]) {
    const s = restore(JSON.stringify({ ...legacy, coins: 727 }));
    assert.equal(s.cityId, 'hangzhou');
    assert.ok(selectCity(s, 'wuhan'));
    const loaded = restore(serializeSave(s));
    assert.equal(loaded.cityId, 'wuhan');
    assert.equal(loaded.coins, 727);
    assert.equal(isDifficultyUnlocked(loaded, 1), false);
    assert.ok(!selectCity(loaded, 'unknown'));
  }
  const s = restore(null);
  const hz = new Game(s);
  hz.fed = 600;
  hz.finish('夜市销冠');
  assert.match(hz.hookLine, /武汉/);
  assert.equal(s.market.wuhanFed, 0);
  assert.ok(selectCity(s, 'wuhan'));
  let previous = 0;
  for (const diff of [0, 1, 2]) {
    assert.ok(isDifficultyUnlocked(s, diff));
    const g = new Game(s, undefined, undefined, undefined, 0, diff);
    assert.equal(g.cityId, 'wuhan');
    assert.equal(g.notice, g.city.introLine);
    const base = mod.DIFFICULTIES[diff];
    assert.ok(g.diffCfg.hpMul > base.hpMul && g.diffCfg.spdMul > base.spdMul);
    if (diff < 2) assert.ok(g.diffCfg.hpMul < mod.DIFFICULTIES[diff + 1].hpMul);
    g.seeded = true;
    g.time = 299.95;
    g.tick(0.1, 0, 0);
    assert.ok(g.boss.maxHp > previous);
    previous = g.boss.maxHp;
    g.boss.hp = 1;
    g.bossInvuln = 0;
    const before = g.coins;
    g.hit(g.boss, 0, 999999);
    assert.equal(g.coins - before, g.scaleCoins(80) + [40, 60, 80][diff]);
    assert.equal(g.result, '夜市销冠');
    assert.ok(g.firstClearTag && !g.firstClearTag.includes('武汉站') && s.wuhanClears[diff]);
    assert.deepEqual(s.clears, [true, false, false]);
    const next = g.continueNight();
    assert.equal(next.cityId, 'wuhan');
    assert.deepEqual(next.settlementTags, []);
    assert.ok(g.settlementTags.includes('武汉通关 +' + [40, 60, 80][diff] + ' 金币'));
    const paid = s.coins;
    g.finish('夜市销冠');
    assert.equal(s.coins, paid);
    next.fed = 800;
    next.finish('提前打烊');
    assert.equal(s.market.wuhanFed, diff + 1);
    const again = new Game(s, undefined, undefined, undefined, 0, diff);
    again.finish('夜市销冠');
    assert.equal(again.firstClearTag, '');
    assert.equal(s.stamps.length, 2);
  }
  assert.deepEqual(s.stamps, ['chef_zhang@hangzhou', 'chef_zhang@wuhan']);
  assert.ok(claimMilestone(s, 30));
  const back = restore(serializeSave(s));
  assert.ok(!claimMilestone(back, 30));
  assert.ok(back.wuhanClears.every(Boolean));
  assert.deepEqual(back.market.history[0], [600]);
  assert.deepEqual(back.market.history[3], [1]);
  selectCity(back, 'hangzhou');
  assert.ok(!isDifficultyUnlocked(back, 2));
  selectCity(back, 'wuhan');
  back.market.counts = mod.orders(back).map(order => order[2]);
  const start = back.coins, tickets = back.market.tickets;
  for (const n of [250, 250, 800]) {
    const run = new Game(back);
    run.fed = n;
    run.finish('提前打烊');
  }
  assert.equal(back.market.wuhanFed, WUHAN_ORDER.target);
  const reload = restore(serializeSave(back));
  const exit = new Game(reload);
  exit.fed = 500;
  exit.bankRunProgress();
  assert.equal(reload.coins, back.coins, '重启后中途收摊不能重复领取武汉加单');
  assert.equal(back.coins - start, WUHAN_ORDER.reward);
  assert.equal(back.market.tickets, tickets);
  refreshDay(back, Date.now() + 86400000);
  assert.equal(back.market.wuhanFed, 0);
}

const gCount = new Game(restore(null));
gCount.buffPicked = 3;
gCount.reactions = 2;
gCount.finish('忙不过来');
assert.equal(gCount.save.buffPicked, 3);
assert.equal(gCount.save.tasteReactions, 2);
const round = restore(serializeSave(gCount.save));
assert.equal(round.buffPicked, 3);
assert.equal(round.tasteReactions, 2);
assert.deepEqual(round.stamps, []);

assert.ok(webSrc.includes('id="prep-ban"') && webSrc.includes('id="stamp-grid"') && webSrc.includes('id="hud-buffs"'), '备菜台禁选、印章簿与增益条必须出现在页面骨架里');

// 27. 深度审查回归守卫：郭帅护盾循环、万顺大师突破、翔叔投射范围、3级秘方机制与新增手绘素材校验
const gAfuRegen = new Game(restore(JSON.stringify({ totalFed: 300 })), () => {}, () => {}, () => {}, 1, 0, 2);
gAfuRegen.seeded = true;
gAfuRegen.spawnIn = 999;
gAfuRegen.afuShield = 25;
gAfuRegen.shield = 25;
gAfuRegen.stillTime = 1.0;
gAfuRegen.stillShieldCd = 0.01;
// 吃一次 25 点伤把护盾打碎，afuShield 必须同步扣减，之后站定可继续攒盾
const hitMob = gAfuRegen.guests.add(5, 0, 0);
hitMob.hp = hitMob.maxHp = 9999;
hitMob.r = 39;
gAfuRegen.enemyBullets.push({ x: 0, y: 0, vx: 0, vy: 0, r: 20, life: 1, dmg: 25, kind: 'boss' });
gAfuRegen.tick(0.05, 0, 0);
assert.equal(gAfuRegen.afuShield, 0, '郭帅护盾被击碎后 afuShield 必须同步清零');
gAfuRegen.enemyBullets.length = 0;
hitMob.life = 0;
gAfuRegen.stillTime = 1.0;
gAfuRegen.stillShieldCd = 0.01;
gAfuRegen.tick(0.05, 0, 0);
assert.ok(gAfuRegen.shield > 0 && gAfuRegen.afuShield > 0, '郭帅护盾被打碎后停步应能重新生成护盾');

const gTieMaster = new Game(restore(JSON.stringify({ wins: 1 })), () => {}, () => {}, () => {}, 0, 0, 3);
gTieMaster.weapons = [6, 6, 0, 0, 0, 0, 0, 0];
const beforeBonus = gTieMaster.heavyGunBonus(0);
gTieMaster.choices = [MASTERY_BASE];
gTieMaster.choose(MASTERY_BASE);
assert.ok(Math.abs(gTieMaster.heavyGunBonus(0) - beforeBonus - 0.12) < 0.001, '万顺大师突破每级应增加 12% 精兵倍率');

// 六位摊主、黄金配方先到先得、三选一与操作反馈。
{
  function buildChef(chef, starter = 0, difficulty = 2) {
    const save = restore(null);
    save.chefs.fill(true);
    save.unlocked.fill(true);
    save.book.fill(true);
    Object.assign(save, { wins: 1, tasteReactions: 20, buffPicked: 10, bestCoins: 400 });
    const g = new Game(save, undefined, undefined, undefined, starter, difficulty, chef);
    g.seeded = true;
    g.spawnIn = 999;
    return g;
  }
  function target(g, x, kind = 0) {
    const m = g.guests.add(kind, x, 0);
    m.hp = m.maxHp = 10000;
    m.r = 16;
    return m;
  }
  function pick(g, id) {
    g.choices = [id];
    g.choose(id);
  }
  for (const n of [2, 3]) {
    const g = buildChef(0);
    for (let k = 0; k < n; k++) target(g, 35 + 35 * k);
    target(g, 90).leave = 1;
    g.grid.rebuild(g.guests.items);
    g.dash(1, 0);
    assert.equal(g.perfectCount, 0);
    assert.equal(g.perfectBuff, n === 3 ? 1.5 : 0, '穿过三名在场食客才触发猛火，离场食客不计');
  }
  const hot = buildChef(1, 2);
  const m = target(hot, 80);
  hot.hit(m, 2, 1);
  hot.hit(m, 1, 1);
  assert.equal(hot.spicyReaction, 3);
  for (const w of [1, 2, 3]) {
    if (w === 2) hot.weapons[4] = 1;
    if (w === 3) hot.weapons[0] = 1;
    hot.heat = 0;
    hot.addHeat(10);
    assert.ok(Math.abs(hot.heat - (w === 1 ? 12.4 : 13.6)) < 0.001, '辣味反应加成不能超过三道辣菜');
  }
  const tea = buildChef(2);
  tea.stillTime = 1;
  tea.tick(0.05);
  assert.equal(tea.teaSpeed, 1.28);
  tea.tick(0.05, 1, 0);
  assert.ok(!tea.teaActive && tea.teaSpeed > 1 && tea.teaSpeed < 1.28);
  tea.dash(1, 0);
  tea.teaCarry = 0;
  assert.ok(Math.abs(tea.teaSpeed - 1.14) < 1e-9);
  assert.equal(tea.shield, 0);
  tea.player.x -= 125;
  assert.equal(tea.teaSpeed, 1);
  const specialist = buildChef(3);
  specialist.weapons[0] = 6;
  specialist.weapons[2] = 1;
  assert.ok(Math.abs(specialist.heavyGunBonus(0) - 0.65) < 1e-6);
  const offhand = specialist.heavyGunBonus(2);
  pick(specialist, MASTERY_BASE);
  assert.equal(specialist.heavyGunBonus(2), offhand, '大师突破不能强化另一道菜');
  specialist.weaponMastery[0] = 10;
  assert.ok(Math.abs(specialist.heavyGunBonus(0) - (0.65 + 4 * 0.12)) < 1e-6, '万顺大师突破必须封顶 4 级');
  const beastDamage = [];
  for (const lv of [1, 5]) {
    const pets = buildChef(4, 4);
    pets.weapons[4] = lv;
    pets.cool[4] = 100;
    pets.dash(1, 0);
    assert.equal(pets.shots.items.filter(q => q.kind === 7).length, 2);
    target(pets, pets.player.x + 20);
    pets.grid.rebuild(pets.guests.items);
    mod.stepWeapons(pets, 0.02);
    beastDamage.push(pets.output[7]);
    assert.equal(pets.weapons[7], 0, '主动糖兽不能占用主菜槽');
  }
  assert.ok(beastDamage[1] > beastDamage[0] && beastDamage[0] > 0, '未拿糖画也应随最高主菜成长');
  for (const ring of [true, false]) {
    const cat = buildChef(5);
    cat.cool[0] = 30;
    if (ring) cat.dash(1, 0);
    const guest = target(cat, cat.player.x + 85);
    cat.effects.spawn(cat, cat.player.x, 0, 'buff_chili_oil').wait = 0;
    cat.tick(0.02);
    assert.equal(cat.buffPicked, 1);
    assert.equal(guest.hp < guest.maxHp, ring, '只在铃响中亲手捡增益才额外冲击');
    const hp = guest.hp;
    cat.tick(0.02);
    assert.equal(guest.hp, hp, '同一增益不得重复爆炸');
    assert.equal(cat.coins, 0, '拾取冲击本身不得发金币');
  }
  assert.equal(mod.GOLDEN_PERKS.length, WEAPON_COUNT);
  for (let w = 0; w < WEAPON_COUNT; w++) {
    const g = buildChef(0, w);
    g.level = 5;
    g.weapons[w] = MAX_WEAPON_LV;
    g.xp = g.need;
    g.offer();
    assert.ok(g.choices.includes(8+w) || g.choices.includes(60+w), '单菜满级缺搭档时必须给出进化途径');
    assert.equal(new Set(g.choices).size, 3);
    for (const route of [1, 2]) {
      for (const evolveFirst of [true, false]) {
        const dish = buildChef(0, w);
        dish.weapons[w] = MAX_WEAPON_LV;
        if (evolveFirst) pick(dish, 16+w);
        pick(dish, (route === 1 ? 8 : 60) + w);
        pick(dish, (route === 2 ? 8 : 60) + w);
        if (!evolveFirst) pick(dish, 16+w);
        assert.equal(dish.goldenRoute(w), route, '同级双搭档保留先拿路线');
        assert.equal(dish.goldenText(w), mod.GOLDEN_PERKS[w][route-1]);
        // 第二件搭档升级超过第一件时，动态切换为高等级搭档对应的黄金配方，告别意外锁死
        pick(dish, (route === 2 ? 8 : 60) + w);
        assert.equal(dish.goldenRoute(w), route === 1 ? 2 : 1, '高等级搭档应动态切换黄金配方路线');
      }
    }
  }

  // 橘猫决战招财能量点 + 棱彩「全街辣味传染」「吃饱二次爆香」首领机制 + 「多加一口灶」赠 Lv.2 新菜守卫
  const catBoss = buildChef(5, 0);
  const b = catBoss.spawn(7, 0, 0);
  b.x = 220; b.y = 0;
  catBoss.hp = Math.max(10, catBoss.max - 20);
  catBoss.dash(1, 0);
  const orb = catBoss.loot.items.find((q) => q.life > 0 && q.label === 'cat_bell');
  assert.ok(orb, '橘猫首领战摇铃应在附近生成招财能量点');
  orb.x = catBoss.player.x; orb.y = catBoss.player.y; orb.wait = 0;
  const catHpBefore = catBoss.hp;
  catBoss.tick(0.05);
  assert.ok(catBoss.hp > catHpBefore, '橘猫拾取招财能量点应立刻恢复耐心');
  assert.equal(catBoss.coins, 0, '橘猫招财能量点不得发金币');

  const gSpicyBoss = buildChef(0, 0);
  gSpicyBoss.choices = [37]; gSpicyBoss.choose(37);
  const sb = gSpicyBoss.spawn(7, 0, 0);
  sb.hp = sb.maxHp = 99999;
  for (let k = 0; k < 5; k++) gSpicyBoss.hit(sb, 0, 10);
  assert.ok(gSpicyBoss.texts.items.some((t) => t.label === '辣火灼心！'), '全街辣味传染对首领叠满 5 次辣击应引爆辣火灼心');

  const gPopBoss = buildChef(0, 0);
  gPopBoss.choices = [35]; gPopBoss.choose(35);
  const pb = gPopBoss.spawn(7, 0, 0);
  pb.hp = pb.maxHp = 99999;
  gPopBoss.bossSecDmg = 0;
  for (let k = 0; k < 5; k++) { gPopBoss.bossSecDmg = 0; gPopBoss.hit(pb, 0, 400); }
  assert.ok(gPopBoss.texts.items.some((t) => t.label === '爆香连震！'), '吃饱二次爆香对首领累计受击应触发爆香连震');

  const gStove2 = buildChef(0, 0);
  gStove2.choices = [98]; gStove2.choose(98);
  const newDish = gStove2.choices.find((c) => c < WEAPON_COUNT && gStove2.weapons[c] === 0);
  assert.ok(newDish !== undefined, '多加一口灶免费添菜轮应提供新主菜');
  gStove2.choose(newDish);
  assert.equal(gStove2.weapons[newDish], 2, '多加一口灶赠送的新主菜应直接从 Lv.2 起步');
}

// 烤串分支 A 不应误给全局减速（只有明确写减速的分支/羁绊才减速）
const gNoSlow = new Game(restore(null));
gNoSlow.weapons[0] = 3;
gNoSlow.weaponBranch[0] = 1;
const dummy = gNoSlow.guests.add(0, 120, 0);
dummy.hp = dummy.maxHp = 9999;
dummy.r = 24;
gNoSlow.hit(dummy, 0, 10);
assert.ok(dummy.slow <= 0, '炭火烤串分支 A 不应误挂全局减速');

// 新增手绘素材全部存在且单文件严控体积
for (const rel of [
  'sprites/guest_vip.png',
  'sprites/ui/stamp_seal.png',
  ...Array.from({ length: 6 }, (_, i) => `sprites/icons/chef_${i}.png`),
  ...Array.from({ length: 5 }, (_, i) => `sprites/icons/buff_${i}.png`),
  ...Array.from({ length: 8 }, (_, i) => `sprites/icons/spice_${8 + i}.png`),
  ...Array.from({ length: 5 }, (_, i) => `sprites/cart_${i + 1}.png`),
]) {
  const full = `assets/resources/${rel}`;
  assert.ok(existsSync(full), `缺失新增手绘素材: ${full}`);
  assert.ok(statSync(full).size <= 16 * 1024, `新增素材 ${full} 超出 16 KB 单图预算`);
}

// 28. 微信小游戏原生 Canvas 2D 客户端守卫：入口/模块/构建/工程配置与红线
const wxFiles = readdirSync('wx').filter((f) => f.endsWith('.ts')).map((f) => `wx/${f}`);
for (const f of ['wx/main.ts', 'wx/env.ts', 'wx/ui.ts', 'wx/gfx.ts', 'wx/render.ts', 'wx/hud.ts', 'wx/menu.ts', 'wx/receipt-png.ts', 'wx/open-data.ts', 'wx/global-rank.ts', 'wx/tt-platform.ts', 'wx/privacy.ts', 'wx/api.ts', 'cloudfunctions/chefRank/index.js', 'build-tt.mjs']) {
  assert.ok(existsSync(f), `小游戏客户端缺少核心文件 ${f}`);
}
assert.ok(existsSync('build-wx.mjs') && existsSync('tests/wx-preview.mjs'), '微信小游戏构建脚本与同构预览脚本必须存在');
const wxSrc = wxFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
assert.doesNotMatch(gameSrc + webSrc + wxSrc, /\.shake\b|camZoomPulse|hitJitterX/, '战斗反馈应保持镜头稳定，禁止逐击震屏与缩放');
for (const client of [webSrc, wxSrc]) {
  for (const effect of ['drawSelfie', 'drawBullet', 'drawStove', 'drawCameraShot']) {
    assert.ok(client.includes('.' + effect + '('), '三端需要共用战斗光效 ' + effect);
  }
  assert.ok(!client.includes('e.angle - 0.62'), '拍客预警应使用共用镜头光效，不能恢复硬边扇形');
  for (const event of ['begin','move','release','cancel','draw','startSwipe','endSwipe']) {
    assert.ok(client.includes('dashGesture.' + event + '('), '三端必须接入位移手势 ' + event);
  }
}
for (const [sym, label] of [
  ['wx.createCanvas', '上屏画布'],
  ['wx.getWindowInfo', '窗口与安全区信息'],
  ['wx.createImage', '贴图加载'],
  ['wx.createWebAudioContext', '离线音频解码与合成'],
  ['wx.loadFont', '离线中文字体'],
  ['cv.toTempFilePath', '小票导出到相册'],
  ['wx.onTouchStart', '触屏输入'],
  ['wx.getFriendCloudStorage', '微信好友排行'],
  ['callFunction', '微信云函数全服排行'],
  ['onNeedPrivacyAuthorization', '隐私授权提示'],
  ['wx.setStorageSync', '本地存档'],
]) {
  assert.ok(wxSrc.includes(sym), `微信端必须通过小游戏原生能力 ${sym}（${label}）`);
}
assert.ok(!/https?:\/\//.test(wxSrc), '微信端源码严禁引用外部网络链接');
assert.ok(!/ctx\.filter\s*=/.test(wxSrc), '微信端禁用 ctx.filter（Canvas 2D 性能红线）');
assert.ok(wxSrc.includes('IS_WX') && wxSrc.includes('wx-preview-canvas'), '微信端需保留浏览器同构预览分支');
const buildWxSrc = readFileSync('build-wx.mjs', 'utf8');
for (const needle of ["compileType: 'game'", "'game.js'", "'game.json'", "'project.config.json'", 'WX_APPID', 'target: [\'es2017\']', '4 * 1024 * 1024']) {
  assert.ok(buildWxSrc.includes(needle), `build-wx.mjs 缺少微信小游戏工程配置/预算守卫：${needle}`);
}
const wxMenuSrc = readFileSync('wx/menu.ts', 'utf8');
assert.ok(
  wxMenuSrc.includes('drawDiamond(') &&
    wxMenuSrc.includes('footTop + footBarH - ageH') &&
    !wxMenuSrc.includes('drawLanterns(') &&
    !wxMenuSrc.includes('drawMuteBtn('),
  '微信/抖音端首页必须同步方案 B 全屏画卷左菜单：无圆角胶囊与底部面板、8+ 落位左下角、音效归入右下工具栏且不叠画顶栏矢量灯笼'
);
assert.ok(!wxSrc.includes('loadLocalRank(') && !wxSrc.includes('本机记录'), '微信版仅保留好友榜');
assert.ok(wxSrc.length > 20000, '微信端应为完整 Canvas 客户端实现');

// 29. 后期密度、分级击退防无限连推与经济曲线守卫
// 29.1 Boss 完全免疫击退、精英抗轻推、冲锋骑手霸体、烤串分支 A/超武不可无限击退普通食客
const gKbGuard = new Game(restore(null), () => {}, () => {}, () => {}, 0, 0, 0);
gKbGuard.seeded = true;
gKbGuard.spawnIn = 999;
gKbGuard.weapons[0] = 6;
gKbGuard.weaponBranch[0] = 1;
gKbGuard.passives[0] = 3;
const kbBoss = gKbGuard.spawn(7, 0, 0);
kbBoss.x = 200;
kbBoss.y = 0;
kbBoss.hp = kbBoss.maxHp = 999999;
gKbGuard.knockback(kbBoss, 0, 85, true);
assert.equal(kbBoss.kbx, 0, 'Boss 必须完全免疫所有击退，严禁被推走或打断走位');
const kbElite = gKbGuard.spawn(5, 0, 0);
kbElite.x = 180;
kbElite.y = 10;
kbElite.hp = kbElite.maxHp = 999999;
gKbGuard.knockback(kbElite, 0, 20, false);
assert.equal(kbElite.kbx, 0, '精英大胃王必须免疫烤串等轻击退');
const kbRider = gKbGuard.spawn(4, 0, 0);
kbRider.x = 150;
kbRider.y = 0;
kbRider.wait = 0;
gKbGuard.knockback(kbRider, 0, 85, true);
assert.equal(kbRider.kbx, 0, '冲锋中的催单骑手必须保持霸体免疫击退');
const kbMob = gKbGuard.spawn(0, 0, 0);
kbMob.x = 170;
kbMob.y = 0;
kbMob.hp = kbMob.maxHp = 999999;
for (let s = 0; s < 100; s++) {
  gKbGuard.hp = gKbGuard.max;
  gKbGuard.tick(0.05, 0, 0);
}
assert.ok(Math.hypot(kbBoss.x, kbBoss.y) < 80, 'Boss 在烤串超武连射下应正常贴近玩家，绝不可被无限击退');
assert.ok(Math.hypot(kbElite.x, kbElite.y) < 120, '精英在烤串分支 A 连射下应正常推进，绝不可被无限击退');
assert.ok(Math.hypot(kbMob.x, kbMob.y) < 140, '普通食客受烤串轻推递减后应能推进，绝不可被永久推离');

// 29.2 后期 240s 钳形人潮与高密度验证（不靠堆血牛，靠成团密度维持爽感与压力）
const gLateWave = new Game(restore(null));
gLateWave.time = 239.95;
gLateWave.weapons = [6, 0, 0, 0, 0, 0, 0, 0];
gLateWave.tick(0.1, 0, 0);
assert.ok(gLateWave.notice.includes('钳形人潮'), '240 秒应触发夜宵钳形人潮波次');
for (let s = 0; s < 140; s++) {
  gLateWave.hp = gLateWave.max;
  gLateWave.choices = [];
  gLateWave.tick(0.05, Math.cos(s * 0.04), Math.sin(s * 0.04));
}
const lateAlive = gLateWave.guests.items.filter((e) => e.life > 0 && e.leave <= 0 && e.kind < 5).length;
assert.ok(lateAlive >= 35, `后期 4 分钟成型超武清怪下同屏活怪密度过低 (${lateAlive})，应保持饱满成团人潮`);

// 29.3 经济曲线守卫：单项满级成本有清晰梯度、Boss 战停杂兵金币防刷钱、喂服 Boss 给通关赏金
const singleMaxCost = MOD_COSTS.reduce((sum, c) => sum + c, 0);
assert.ok(singleMaxCost >= 5000, `单项满级改造成本过低 (${singleMaxCost})，会导致首通即点满单项破坏局外循环`);
for (let k = 1; k < MOD_COSTS.length; k++) {
  assert.ok(MOD_COSTS[k] > MOD_COSTS[k - 1], 'MOD_COSTS 必须严格递增');
}
const gBossEcon = new Game(restore(null));
gBossEcon.seeded = true;
gBossEcon.spawnIn = 999;
gBossEcon.time = 299.95;
gBossEcon.tick(0.1, 0, 0);
assert.ok(gBossEcon.boss);
gBossEcon.bossInvuln = 0;
for (let k = 0; k < 20; k++) {
  const m = gBossEcon.guests.add(0, 120 + k * 5, 0);
  m.hp = m.maxHp = 10;
  m.r = 20;
  gBossEcon.hit(m, 0, 999);
}
assert.equal(gBossEcon.loot.items.filter((l) => l.kind === 1).length, 0, 'Boss 战期间普通杂兵不得掉落金币防卡 Boss 刷钱');
const coinsBeforeKillBoss = gBossEcon.coins;
gBossEcon.hit(gBossEcon.boss, 0, 999999);
assert.equal(gBossEcon.result, '夜市销冠');
assert.ok(gBossEcon.coins >= coinsBeforeKillBoss + 80, '喂服关底 Boss 应发放通关营业额赏金');
const maxMilestones = MILESTONES.reduce((sum, m) => sum + m.reward, 0);
assert.ok(maxMilestones < singleMaxCost * mod.mods.length * 0.15, '全部勋章奖励须低于全车改造成本的15%');
assert.ok(mod.MEDAL_BUDGET < singleMaxCost * 0.15, '里程碑一次性金币不得直接冲垮局外成长曲线');

// 摊位进度只在本地存档生效，老档原四项不能重领。
{
  const { visit, collect, jar, gift, orders, refreshDay, closestMedal, MILESTONE_IDS } = mod;
  assert.equal(MILESTONES.length, 34);
  assert.equal(new Set(MILESTONE_IDS).size, 34);
  const old = restore(JSON.stringify({ version: 2, claimed: MILESTONE_IDS.slice(0, 4), totalFed: 10000 }));
  assert.equal(old.market.starter, false);
  assert.equal(gift(old), '');
  assert.equal(closestMedal(old), 4);
  assert.deepEqual(restore(serializeSave(old)).claimed, old.claimed);
  const rich = restore(serializeSave(old));
  Object.assign(rich, { wins: 30, totalBursts: 100, tasteReactions: 5000 });
  rich.book.fill(true);
  rich.clears.fill(true);
  rich.wuhanClears.fill(true);
  rich.chefs.fill(true);
  rich.market.best.fill(500);
  rich.stamps = mod.CHARACTER_IDS.flatMap((id) => [id + '@hangzhou', id + '@wuhan']);
  for (let n = 0; n < 8; n++) {
    const start = rich.coins;
    for (const medal of MILESTONES) claimMilestone(rich, medal.id);
    assert.ok(rich.coins - start <= mod.MEDAL_BUDGET, '一次自动入账不能突破单局上限');
    const run = new Game(rich);
    run.fed = 10;
    run.finish('提前打烊');
  }
  assert.ok(rich.claimed.every(Boolean), '34 枚勋章都必须可获且可领');
  const s = restore(null);
  const hour = 3600000,
    day = 24 * hour,
    now = new Date(2026, 0, 2, 1).getTime();
  visit(s, true, now);
  visit(s, false, now + hour);
  assert.equal(jar(s), 0);
  visit(s, true, now + 2 * hour);
  assert.equal(jar(s), 20);
  visit(s, true, now + hour);
  assert.equal(jar(s), 20);
  visit(s, true, now + 18 * hour);
  assert.equal(jar(s), 240);
  assert.ok(collect(s, true, now + 18 * hour));
  assert.equal(collect(s, true, now + 18 * hour), '');
  assert.equal(s.coins, 480);
  assert.equal(s.market.tickets, 1);
  assert.equal(collect(s, false, now + 18 * hour), '');
  assert.ok(gift(s, -1, now + 18 * hour));
  assert.equal(gift(s, -1, now + 18 * hour), '');
  assert.equal(gift(s, -1, now), '');
  for (let i = 1; i < 6; i++) assert.ok(gift(s, -1, now + i * day));
  assert.equal(s.market.tickets, 0);
  assert.equal(gift(s, 0, now + 6 * day), '');
  assert.ok(gift(s, 5, now + 6 * day));
  assert.ok(s.chefs[5]);
  assert.equal(gift(s, 2, now + 7 * day), '');
  s.chef = 3;
  for (let i = 1; i >= 0; i--) {
    const trial = new Game(s);
    trial.beginService();
    trial.beginService();
    assert.equal(trial.characterId, 3);
    assert.equal(s.market.trials, i);
    assert.equal(s.chefs[3], false);
  }
  assert.equal(new Game(restore(serializeSave(s))).characterId, 0);
  const trialSave = restore(null);
  const free = mod.dailyChef(trialSave);
  assert.ok(free >= 2 && !trialSave.chefs[free]);
  trialSave.chef = free;
  const preview = new Game(trialSave);
  assert.equal(preview.characterId, free);
  assert.equal(mod.dailyChef(trialSave), free);
  const real = new Game(restore(serializeSave(trialSave)));
  real.beginService();
  real.beginService();
  real.coins = 90;
  real.fed = 310;
  real.finish('夜市销冠');
  const after = restore(serializeSave(real.save));
  assert.equal(after.totalFed, 310);
  assert.ok(after.wins && after.coins >= 90 && after.chefs[2]);
  assert.deepEqual(after.stamps, []);
  assert.equal(mod.dailyChef(after), -1);
  assert.equal(mod.dailyChef(after, Date.now() - day), -1);
  assert.ok(mod.dailyChef(after, Date.now() + day) >= 2);
  after.chefs.fill(true);
  assert.equal(mod.dailyChef(after, Date.now() + day), -1);

  const nowSave = restore(null);
  refreshDay(nowSave);
  const list = orders(nowSave);
  assert.equal(new Set(list.map((t) => t[0])).size, 3);
  assert.deepEqual(list, orders(restore(serializeSave(nowSave))));
  for (let i = 0; i < 2; i++) {
    const run = new Game(nowSave);
    for (const [key, , goal] of list) run[key] = goal;
    run.finish('提前打烊');
    run.bankRunProgress();
  }
  assert.equal(nowSave.coins, 240);
  assert.equal(nowSave.market.tickets, 1);
  const draw = new Game(nowSave);
  draw.choices = [0, 1, 4];
  draw.rerolls = 0;
  assert.ok(draw.reroll());
  assert.equal(nowSave.market.tickets, 0);
  assert.equal(draw.adRerollsLeft, 2);
  refreshDay(nowSave, Date.now() + 2 * day);
  assert.deepEqual(nowSave.market.counts, [0, 0, 0]);
}
{
  const util = await build({
    stdin: {
      contents: "export * from './web/meta'; export * from './web/receipt'; export {STYLES} from './web/styles'; export {C} from './wx/ui'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'esm',
    write: false,
  });
  const {
    choiceMark, reactionRows, recommend, receiptStory, CHOICE_META, receiptLocation, PRIMARY_BUTTON, STYLES, C,
    menuGoal, HEX_TITLES, capacityHint, receiptRows, receiptDish, pauseSummary,
  } = await import(
    'data:text/javascript;base64,' + Buffer.from(util.outputFiles[0].text).toString('base64')
  );
  const s = restore(null);
  const run = new Game(s);
  const ladle = CHOICE_META(run, 94);
  assert.equal(ladle.icon, './sprites/icons/ui_ladle.png', '宽口大炒勺须显示炒勺图标，不能与火焰伤害混淆');
  assert.equal(ladle.desc.replace(/\s/g, ''), '全菜范围+15%');
  assert.ok(receiptLocation(run).includes(mod.CURRENT_CITY.mapName) && !/\d+:\d+/.test(receiptLocation(run)));
  const wh = new Game(restore(JSON.stringify({ wins: 1, cityId: 'wuhan' })));
  const seasonRun = new Game(restore(null));
  seasonRun.maxCombo = 120;
  seasonRun.bursts = 25;
  seasonRun.fed = 3600;
  seasonRun.elitesFed = 18;
  seasonRun.finish('提前打烊');
  assert.equal(receiptStory(seasonRun).stamp,mod.seasonInfo(seasonRun.save.market).name);
  assert.equal(seasonRun.seasonBonus,360);
  const cd = restore(JSON.stringify({ wins: 2, wuhanClears: [true], cityId:'chengdu' }));
  for (const [i, dish] of ['串串香','钟水饺','冒菜','三大炮'].entries()) {
    const local = new Game(cd, undefined, undefined, undefined, i);
    const card = CHOICE_META(local, i);
    assert.equal(card.title, dish);
    assert.ok(card.icon.includes('cd_') && existsSync('assets/resources/' + card.icon));
    for (const id of [41+i*2,42+i*2,16+i,86+i]) {
      assert.equal(CHOICE_META(local, id).icon, card.icon);
      assert.notEqual(CHOICE_META(local,id).title, CHOICE_META(run,id).title);
    }
    local.weapons[i] = 5;
    local.passives[i] = 1;
    local.xp = local.need;
    local.offer();
    assert.ok(local.choices.includes(16+i));
    local.choose(16+i);
    assert.equal(receiptDish(i,6,undefined,local).label, local.menu.packageNames[i]);
  }
  assert.equal(mod.learnedRecipes(restore(serializeSave(cd))),4);
  assert.ok(!cd.book.some(Boolean) && !cd.wuhanBook.some(Boolean));
  cd.book.fill(true);
  cd.wuhanBook.fill(true);
  cd.chengduBook.fill(true);
  assert.equal(mod.learnedRecipes(cd),18,'三地同一道通用菜不得重复计算');
  assert.match(receiptLocation(new Game(cd)), /成都/);
  const localDishes = ['热干面','面窝','藕汤','鸭脖','豆皮','蛋酒'];
  assert.deepEqual(wh.menu.dishes.slice(0, 6), localDishes);
  const book = wh.save;
  for (const [i, name] of localDishes.entries()) {
    const local = new Game(book, undefined, undefined, undefined, i);
    const card = CHOICE_META(local, i);
    assert.equal(card.title, name);
    assert.ok(card.icon.includes('wh_') && existsSync('assets/resources/' + card.icon));
    for (const choice of [41+i*2,42+i*2,16+i,86+i]) {
      assert.equal(CHOICE_META(local, choice).icon, card.icon);
      assert.notEqual(CHOICE_META(local, choice).title, CHOICE_META(run, choice).title);
    }
    local.weapons[i] = 5;
    local.passives[i] = 1;
    local.xp = local.need;
    local.offer();
    assert.ok(local.choices.includes(16+i), name + '与调料搭档必须能进化');
    local.choose(16+i);
    local.output[i] = 100;
    assert.equal(local.getDamageReport()[0].name, local.menu.packageNames[i]);
    assert.equal(receiptDish(i,6,undefined,local).label,local.menu.packageNames[i]);
  }
  const again = restore(serializeSave(book));
  assert.equal(mod.learnedRecipes(again), 6);
  assert.deepEqual(again.wuhanBook, [true,true,true,true,true,true,false,false]);
  assert.ok(!again.book.some(Boolean));
  assert.ok(mod.selectCity(again,'hangzhou'));
  assert.equal(new Game(again).bookDamageMul, 1);
  assert.equal(CHOICE_META(run,0).title,'炭火烤串签');
  assert.equal(wh.menu.guests[7],wh.city.bossName);
  assert.notEqual(wh.menu.guests[0],run.menu.guests[0]);
  assert.notEqual(wh.menu.guests[1],run.menu.guests[1]);
  const cues = [];
  const mix = new Game(book, id => cues.push(id));
  mix.seeded = true;
  mix.spawnIn = 999;
  mix.cool.fill(999);
  const target = mix.spawn(0);
  target.x = 275; target.y = 0;
  mix.cityDishCd = .01;
  mix.tick(.05,0,0);
  assert.ok(target.slow <= 0 && mix.mixRadius === 230);
  mix.weapons[1] = 1;
  assert.ok(choiceMark(mix,4).includes('过早'));
  mix.weapons[4] = 1;
  assert.equal(mix.synergyLevel('street'),3);
  mix.cityDishCd = .01;
  mix.tick(.05,0,0);
  assert.ok(target.slow > 0 && target.kbx < 0 && mix.mixRadius === 320, '过早三样扩大拌面聚拢范围');
  assert.equal(cues.filter(x=>x==='mix_noodles').length, 2);
  mix.time = 299.95;
  mix.tick(.1,0,0);
  assert.ok(mix.boss && cues.includes('wuhan_enter'));
  mix.boss.hp *= .49;
  mix.bossBulletCd = .6;
  mix.tick(.05,0,0);
  assert.ok(Number.isFinite(mix.volleyAim), '宗师半血即预告挑面扇形方向');
  wh.finish('夜市销冠');
  assert.match(receiptLocation(wh), /武汉.*江汉路/);
  assert.match(receiptStory(wh).content, /江汉路/);
  assert.doesNotMatch(JSON.stringify(receiptStory(wh)), /杭州|西湖|美食荒漠/);
  for (const src of [webSrc, wxSrc]) {
    assert.ok(src.includes('继续游戏') && !src.includes('继续颠勺'), '暂停主按钮只恢复游戏，请用「继续游戏」');
    assert.ok(!/营业时刻|formatNightClock/.test(src), '屏显和保存小票都不要再展示虚拟钟点');
    assert.doesNotMatch(src, /\be\.taunt\b/, '交战时不要在普通食客头上绘制闲聊气泡');
  }

  // 主页仍可打开勋章。保留目标以外的数字，例如博主的粉丝数。
  assert.equal(menuGoal(mod.MILESTONES[11], 2), '勋章 · 摊主 2/6');
  assert.equal(menuGoal(mod.MILESTONES[0], 12), '勋章 · 累计喂饱食客 12/50');
  assert.ok(menuGoal(mod.MILESTONES[3], 0).includes('500 万粉'));
  assert.equal(mod.CURRENT_CITY.bossTauntStart, '5 分钟后直播打假！');
  assert.doesNotMatch(webSrc, /start-cursor|menu-hero-rule|showEmptySlots|pause-stat-v/);
  assert.doesNotMatch(wxSrc, /drawDiamond\(leftX \+ 10, startMidY|cells.push\(\{ icon: ''/);
  assert.ok(webSrc.includes('rc-time') && webSrc.includes('营业时长'));
  assert.ok(wxSrc.includes('receiptRows(g, save)') && wxSrc.includes('receiptRows(game, save)'));

  const demo = new Game(restore(null));
  demo.hexRound = true;
  for (const h of mod.HEX_AUGMENTS) {
    demo.hexTier = h.tier;
    const badge = CHOICE_META(demo, h.id).badge;
    assert.ok(HEX_TITLES[h.tier] && (h.gamble ? badge === '高危博弈' : ['', '契合'].includes(badge)), h.name + ' 同阶牌仅标契合或风险');
  }
  demo.hexRound = false;
  assert.equal(CHOICE_META(demo, 94).badge, HEX_TITLES.silver, '混选仍需显示品阶');
  assert.equal(capacityHint(demo), '');
  demo.weapons = [6, 6, 4, 0, 0, 0, 0, 0];
  demo.passives.fill(1, 0, 4);
  assert.equal(capacityHint(demo), '主菜 3/4 · 调料 4/4');
  demo.hexes[mod.HEX_AUGMENTS.findIndex(h => h.id === 98)] = true;
  assert.equal(capacityHint(demo), '调料 4/4', '多加一口灶后不能误报只差一格');
  demo.time = 300;
  demo.overtime = 22;
  demo.fed = 88;
  demo.coins = 420;
  assert.equal(pauseSummary(demo), '营业 05:22 · 喂饱 88 人 · 420 金币');
  assert.equal(receiptDish(0, 6, demo.getDamageReport()[0]).ace, false);
  demo.output = [9200, 7100, 3800, 0, 0, 0, 0, 0];
  const lead = demo.getDamageReport()[0];
  assert.equal(receiptDish(0, 6, lead).ace, true);
  assert.equal(receiptDish(0, 6, lead).label, '招牌烤串 46%');
  assert.equal(receiptDish(1, 6, lead).ace, false);
  for (const result of ['夜市销冠', '提前打烊', '忙不过来']) {
    const end = new Game(restore(null));
    Object.assign(end, { result, time: 300, overtime: 22 });
    const lines = Object.fromEntries(receiptRows(end, end.save));
    assert.equal(lines['营业时长'], '05:22');
    assert.equal(lines['营业结果'], result === '夜市销冠' ? undefined : result);
    assert.ok(!('王牌菜品' in lines));
  }

  const luminance = (hex, brightness = 1) => {
    const rgb = hex.slice(1).match(/../g).map(pair => {
      const v = Math.min(255, Math.round(parseInt(pair, 16) * brightness)) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const checkContrast = (a, b, label) => {
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= 4.5, label + '对比度为 ' + ratio.toFixed(2) + '，请调整字色或底色至至少 4.5:1');
  };
  const hover = Number(STYLES.match(/\.btn-primary:hover\{filter:brightness\(([\d.]+)\)/)?.[1] || 1);
  for (const color of [PRIMARY_BUTTON.top, PRIMARY_BUTTON.bottom]) {
    checkContrast(1, luminance(color, Math.max(1, hover)), '继续游戏和再来一摊的白字');
  }
  checkContrast(luminance(C.paperTagInk), luminance(C.paperTag), '小游戏首通标签');
  const tag = STYLES.match(/\.receipt \.r-bonus-tag\{[^}]*background:(#\w+);color:(#\w+)/);
  assert.ok(tag, '请核对小红书首通标签的背景和文字颜色');
  checkContrast(luminance(tag[1]), luminance(tag[2]), '小红书首通标签');

  assert.equal(run.nextBarrel, 15);
  run.beginService();
  run.facing = Math.PI / 2;
  run.time = 6;
  run.schedule(0.02);
  assert.equal(run.nextBarrel, 39);
  assert.equal(run.guideBarrel.y, run.player.y + 170);
  assert.equal(
    run.guests.items.filter((e) => e.kind === 0 && Math.hypot(e.x - run.guideBarrel.x, e.y - run.guideBarrel.y) < 56)
      .length,
    4,
  );
  run.grid.rebuild(run.guests.items);
  run.time = 8;
  run.schedule(0.02);
  assert.ok(run.loot.items.some((item) => item.label === 'buff_chili_oil'));
  run.time = 12;
  run.schedule(0.02);
  run.offer();
  assert.equal(run.level, 2);
  assert.ok(run.choices.includes(recommend(run)));
  run.time = 25;
  run.schedule(0.02);
  assert.ok(run.guests.items.some((e) => e.kind === 4 && e.wait > 0));
  assert.equal(run.pulseUntil, 27);
  run.time = 28;
  for (const bit of [1, 2, 4, 8]) {
    run.hint(bit);
    run.stepHints(3);
    assert.ok(run.hintText);
  }
  const replay = new Game(restore(serializeSave(s)));
  replay.beginService();
  assert.equal(replay.nextBarrel, 15);
  for (const bit of [1, 2, 4, 8]) replay.hint(bit);
  replay.stepHints(1);
  assert.equal(replay.hintText, '');
  assert.match(choiceMark(run, 1), /蒸汽/);
  assert.match(choiceMark(run, 4), /重辣2.*街头2/);
  assert.match(choiceMark(run, 3), /街头2[\s\S]*蒸汽/);
  const linked = new Game(restore(null));
  linked.choices = [4];
  linked.choose(4);
  assert.match(linked.bond.label, /重辣川渝 2件/);
  linked.advanceFeedback(1.7);
  assert.match(linked.bond.label, /街头绝活 2件/);
  linked.advanceFeedback(1.7);
  linked.choices = [4];
  linked.choose(4);
  assert.equal(linked.bond, undefined);
  assert.match(choiceMark(linked, 2), /重辣3/);
  linked.choices = [2];
  linked.choose(2);
  assert.match(linked.bond.label, /重辣川渝 3件/);
  assert.deepEqual(linked.newBonds(6), []);
  run.weapons[0] = 4;
  for (const id of [10, 62]) assert.match(choiceMark(run, id), /烤串进化/);
  run.weapons[1] = 1;
  assert.equal(reactionRows(run).filter((row) => row.startsWith('已')).length, 1);
  assert.equal(choiceMark(run, 3).includes('蒸汽'), false);
  assert.equal(run.output[2], 0, '首桶不能让未上场的火锅变成王牌');
  run.flavours.add('steam');
  run.output[0] = 40;
  run.output[1] = 60;
  run.weaponBranch[1] = 1;
  run.hexes[14] = true;
  run.fed = 50;
  s.market.history[0] = [10, 50, 40, 60];
  run.finish('提前打烊');
  const story = receiptStory(run);
  assert.match(story.line, /50%/);
  assert.match(story.content, /60%/);
  assert.match(story.content, /滚烫蒸汽/);
  assert.ok(story.content.includes(mod.BRANCH_NAME[1][0]) && story.content.includes(HEX_AUGMENTS[14].name));
  assert.deepEqual(receiptStory(run), story);
  assert.equal(s.market.history[0].length, 5);
  const original = Math.random;
  try {
    for (const [roll, count] of [
      [0.2, 1],
      [0.9, 2],
      [0.99, 3],
      [0.149, 3],
    ]) {
      const g = new Game(restore(null));
      g.hp = 30;
      g.boxes = 1;
      g.xp = g.need;
      let first = true;
      Math.random = () => {
        if (!first) return original();
        first = false;
        return roll;
      };
      g.offer();
      const hp = count === 3 ? 55 : 30;
      assert.equal(g.giftCount, count);
      assert.equal(g.hp, hp);
      g.reroll();
      for (let i = 1; i <= count; i++) {
        assert.equal(g.giftIndex, i);
        assert.equal(g.giftSerial, 1);
        assert.equal(g.level, 1);
        g.choose(g.choices.find((c) => c < 16) ?? g.choices[0]);
      }
      assert.equal(g.level, 2, '礼盒发完还要结算经验升级');
      assert.equal(g.chest, false);
    }
  } finally {
    Math.random = original;
  }
}

// 30. 更新日志与已读状态守卫：三端各自独立、日期倒序、关闭后不再重复弹出且旧版不覆盖新版
for (const f of ['assets/scripts/updates.ts', 'web/updates.ts', 'wx/updates.ts']) {
  assert.ok(existsSync(f), `缺少更新日志与反馈模块: ${f}`);
}
const updatesBundle = await build({
  entryPoints: ['assets/scripts/updates.ts'],
  bundle: true,
  format: 'cjs',
  write: false,
});
const updatesMem = new Map();
const updatesMod = { exports: {} };
runInNewContext(updatesBundle.outputFiles[0].text, {
  module: updatesMod,
  exports: updatesMod.exports,
  localStorage: {
    getItem: (k) => (updatesMem.has(k) ? updatesMem.get(k) : null),
    setItem: (k, v) => updatesMem.set(k, String(v)),
  },
});
const { releases: getReleases, updateLog: getUpdateLog } = updatesMod.exports;
for (const ed of ['wx', 'tt', 'web']) {
  const list = getReleases(ed);
  assert.ok(list.length >= 2, `${ed} 端更新日志至少保留两条记录`);
  for (let i = 0; i < list.length; i++) {
    assert.match(list[i].date, /^\d{4}-\d{2}-\d{2}$/, `${ed} 端日期格式应为 YYYY-MM-DD`);
    assert.ok(Number.isInteger(list[i].revision) && list[i].revision >= 1);
    assert.ok(Array.isArray(list[i].lines) && list[i].lines.length >= 1);
    if (i > 0) assert.ok(list[i - 1].date >= list[i].date, `${ed} 端更新日志必须按日期倒序`);
  }
  const u = getUpdateLog(ed);
  assert.equal(u.unread(), true, `${ed} 端首次打开应判定有未读更新`);
  u.dismiss();
  assert.equal(u.unread(), false, `${ed} 端关闭后同版本不得再次自动弹出`);
}
// 更高已读版本不会被旧包覆盖
updatesMem.set('night_market_chef_updates_wx', '20991231001');
const uOld = getUpdateLog('wx');
assert.equal(uOld.unread(), false);
uOld.dismiss();
assert.equal(updatesMem.get('night_market_chef_updates_wx'), '20991231001', '旧包不得覆盖更新版本的已读进度');

// 小红书官方赞赏能力（9.53.3+ 版本门禁、默认隐藏与安全降级）
{
  const modalsSrc = readFileSync('web/modals.ts', 'utf8');
  assert.ok(modalsSrc.includes('class="menu-age-link hidden" id="btn-reward-menu"'), '首页赞赏入口默认必须隐藏，仅小红书 9.53.3+ 展示');
  assert.ok(modalsSrc.includes('class="btn btn-tip hidden" id="btn-reward-receipt"'), '小票赞赏入口默认必须隐藏，仅小红书 9.53.3+ 展示');
  const platBundle = await build({
    entryPoints: ['assets/scripts/platform.ts'],
    bundle: true,
    format: 'cjs',
    write: false,
  });
  const fakeGlobal = { xhs: undefined };
  const platMod = { exports: {} };
  runInNewContext(platBundle.outputFiles[0].text, {
    module: platMod,
    exports: platMod.exports,
    globalThis: fakeGlobal,
    window: fakeGlobal,
    Date,
    Math,
    Number,
    Promise,
    WeakMap,
    Array,
    JSON,
    setTimeout,
    clearTimeout,
  });
  const { platform: plat, parseXhsClientVersion, XHS_REWARD_MIN_VERSION } = platMod.exports;
  assert.equal(XHS_REWARD_MIN_VERSION, 9533);
  assert.equal(parseXhsClientVersion(9533001), 9533);
  assert.equal(parseXhsClientVersion('9532999'), 9532);
  assert.equal(parseXhsClientVersion(undefined), 0);

  // 非小红书环境
  assert.equal(await plat.canXhsRewardAuthor(), false);
  assert.equal(await plat.xhsRewardAuthor(), 'unsupported');

  // 低版本客户端（9.53.2）：即使存在方法也必须拒绝调用
  let lowCalled = 0;
  fakeGlobal.xhs = {
    launchOptions: { miniToolEnv: { buildVersion: 9532999 } },
    miniTool: { rewardAuthor: async () => { lowCalled++; return { errMsg: 'rewardAuthor:ok' }; } },
  };
  assert.equal(await plat.canXhsRewardAuthor(), false, '低于 9.53.3 的小红书客户端不得展示赞赏入口');
  assert.equal(await plat.xhsRewardAuthor(), 'unsupported');
  assert.equal(lowCalled, 0, '低于 9.53.3 不得触发 rewardAuthor');

  // 同步版本 9.53.3+：正常调起
  let syncCalled = 0;
  fakeGlobal.xhs = {
    launchOptions: { miniToolEnv: { buildVersion: 9533004 } },
    miniTool: { rewardAuthor: async () => { syncCalled++; return { errMsg: 'rewardAuthor:ok' }; } },
  };
  assert.equal(await plat.canXhsRewardAuthor(), true);
  assert.equal(await plat.xhsRewardAuthor(), 'ok');
  assert.equal(syncCalled, 1);

  // 异步 getLaunchOptions 回退 + 异常降级
  fakeGlobal.xhs = {
    miniTool: {
      getLaunchOptions: async () => ({ miniToolEnv: { buildVersion: '9540001' } }),
      rewardAuthor: async () => { throw new Error('cancel'); },
    },
  };
  assert.equal(await plat.canXhsRewardAuthor(), true);
  assert.equal(await plat.xhsRewardAuthor(), 'failed');
}

{
  function cart(lv) {
    const save = restore(null);
    save.mods.fill(lv);
    return new Game(save);
  }
  for (const lv of [3, 4, 7, 8]) {
    const g = cart(lv);
    const events = [];
    g.onMoment = e => events.push(e);
    assert.equal(g.heat, lv >= 4 ? g.heatThreshold * 0.2 : 0);
    g.ignite();
    assert.equal(g.fever, lv === 8 ? 9 : 8);
    assert.equal(g.dashTarget(1,0).x, lv >= 4 ? 165 : 150);
    const e = g.guests.add(0, 30, 10);
    e.hp = e.maxHp = 1000;
    g.noteTaste(e,'fresh');
    g.noteTaste(e,'spicy');
    assert.equal(e.reactCd, lv >= 4 ? 1.35 : 1.5);
    assert.equal(g.tasteFx[0].kind, 'steam');
    g.hp -= 20;
    g.choices = [16];
    g.choose(16);
    assert.equal(g.max - g.hp, lv === 8 ? 5 : 20);
    assert.deepEqual(events, ['evolution']);
    g.dashInvuln = 0;
    g.shield = 10;
    g.damagePlayer(10);
    assert.equal(events.length, 1);
    g.damagePlayer(g.hp + 2);
    assert.equal(g.hp, lv >= 4 ? 1 : 0);
    assert.equal(events[1], 'hurt');
    if (lv >= 4) {
      assert.equal(g.dashInvuln, 1.2);
      g.dashInvuln = 0;
      g.damagePlayer(2);
      assert.equal(g.hp, 0);
    }
    const dash = cart(lv);
    const rider = dash.guests.add(4, 50, 0);
    rider.wait = 0;
    dash.dash(1, 0);
    assert.equal(dash.perfectCount, 1);
    assert.equal(dash.loot.items.filter(q => !q.kind && q.power === 1).length, lv === 8 ? 1 : 0);
    const h = cart(lv);
    const buff = h.loot.add(mod.LOOT_BUFF, 206 * (1 + lv * 0.12) * mod.BUFF_PICKUP_RATIO * 1.1, 0);
    buff.magnetic = false;
    buff.label = 'buff_chili_oil';
    h.clock = 59.99;
    h.tick(1/60);
    assert.equal(h.shield, lv === 8 ? 10 : 0);
    assert.equal(h.buffPicked, lv >= 4 ? 1 : 0);
    h.collectMagnet();
    assert.equal(h.magnetHaste, lv === 8 ? 2 : 0);
  }
}

console.log(`全部 2.0 单元测试（含 8 武器 DPS 平衡守卫、角色/秘方/增益/味觉反应/双阶段Boss/6x8改造退回、工程红线与 UI/UX 守卫、AGENTS 骨架防漂移守卫，${HEX_AUGMENTS.length} 张招牌绝活，离线音频 ${(audioBytes / 1024).toFixed(1)} KB，离线字体 ${(fontBytes / 1024).toFixed(1)} KB）通过！`);

// 成都老档、普通/进阶/地狱分城存储、两处补给与变脸安全区。
{
  const bad = restore(JSON.stringify({wins:1,cityId:'chengdu',chengduClears:[true],chengduBook:[true],stamps:['chef_zhang@chengdu']}));
  assert.equal(bad.cityId,'hangzhou');
  assert.ok(!mod.selectCity(bad,'chengdu') && !bad.chengduBook.some(Boolean) && !bad.stamps.length);
  mod.selectCity(bad,'wuhan');
  const wh = new Game(bad);
  wh.finish('夜市销冠');
  assert.match(wh.firstClearTag,/成都/);
  assert.ok(mod.selectCity(bad,'chengdu'));
  const s = restore(serializeSave(bad));
  for (let i=0; i<3; i++) {
    assert.ok(isDifficultyUnlocked(s,i));
    const g = new Game(s,undefined,undefined,undefined,0,i);
    assert.equal(g.rivalName,'变脸班主');
    assert.equal(g.menu.guests[7],g.rivalName);
    g.time = 300;
    const boss = g.spawn(7);
    boss.hp = 1;
    g.hit(boss,0,100);
    assert.equal(g.cityBonus,[60,80,100][i]);
    assert.equal(g.result,'夜市销冠');
    assert.equal(g.save.market.history[6+i].length,1);
  }
  const back = restore(serializeSave(s));
  assert.deepEqual(back.chengduClears,[true,true,true]);
  assert.deepEqual(back.wuhanClears,[true,false,false]);
  assert.deepEqual(back.clears,[true,false,false]);
  assert.ok(back.stamps.includes('chef_zhang@chengdu'));
  const g = new Game(back);
  g.seeded = true;
  g.spawnIn = 999;
  Object.assign(g.player,g.teaTables[0]);
  g.tick(.04);
  assert.ok(g.heat >= 24);
  g.hp -= 20;
  Object.assign(g.player,g.teaTables[1]);
  g.tick(.04);
  assert.equal(g.hp,g.max-20);
  g.clock += 26;
  g.tick(.04);
  assert.equal(g.hp,g.max-20,'一直停在茶座不可自动续杯');
  g.player.x = 0;
  g.tick(.04);
  Object.assign(g.player,g.teaTables[1]);
  g.tick(.04);
  assert.equal(g.hp,g.max-8);
  const shot = d => ({x:g.player.x+d,y:g.player.y,vx:0,vy:0,r:10,life:3,kind:'boss',dmg:12});
  g.enemyBullets.push(shot(180),shot(320),shot(400));
  g.cityDishCd=.01;
  g.tick(.04);
  assert.equal(g.enemyBullets.length,2);
  g.weapons[1]=g.weapons[2]=1;
  g.cityDishCd=.01;
  g.tick(.04);
  assert.equal(g.enemyBullets.length,1);
  const boss = g.spawn(7);
  boss.hp = boss.maxHp / 2;
  g.tick(.04);
  assert.equal(g.bossPhase,2);
  assert.equal(g.spotlights.length,0);
  for (const [red, inside, cost] of [[true,true,14],[false,true,0],[true,false,0],[false,false,14]]) {
    g.clock += 4;
    g.changeFace(.04,boss);
    assert.equal(g.face.red,red);
    const f = g.face;
    g.player.x = f.x + (inside ? 0 : f.r + 1);
    g.player.y = f.y;
    const hp = g.hp;
    g.changeFace(1.6,boss);
    assert.equal(g.hp,hp-cost);
    assert.equal(g.face,undefined);
  }
}

// 营业日只前进。把测试日期放在未来，防止本机日期推进到别的赛季。
{
  const s = restore(null);
  const start = new Date(2027,0,1,12).getTime() + 84 * 365 * 86400000;
  const day = 86400000;
  mod.refreshDay(s,start);
  assert.equal(mod.seasonInfo(s.market).left,28);
  assert.equal(mod.seasonInfo(s.market).name,'锦里灯会');
  const g = new Game(s);
  g.fed = 3600;
  g.reactions = 120;
  g.maxCombo = 120;
  g.finish('提前打烊');
  assert.equal(g.seasonBonus,360);
  assert.equal(s.market.season[4],0);
  const wallet = s.coins;
  g.finish('提前打烊');
  g.bankRunProgress();
  assert.equal(s.coins,wallet);
  const back = restore(serializeSave(s));
  const next = new Game(back);
  next.fed = 3600;
  next.bursts = 25;
  next.finish('提前打烊');
  assert.equal(next.seasonBonus,0);
  mod.refreshDay(back,start+27*day);
  assert.equal(mod.seasonInfo(back.market).left,1);
  assert.equal(mod.seasonInfo(back.market).done,4);
  mod.refreshDay(back,start+28*day);
  assert.equal(mod.seasonInfo(back.market).name,'江城早市');
  assert.equal(mod.seasonInfo(back.market).done,0);
  const last = new Game(back);
  last.buffPicked = 48;
  last.bankRunProgress();
  assert.equal(last.seasonBonus,60);
  mod.refreshDay(back,start);
  assert.equal(mod.seasonInfo(back.market).done,1);
  mod.refreshDay(back,start+56*day);
  assert.equal(mod.seasonInfo(back.market).name,'湖滨茶会');
  assert.equal(mod.seasonInfo(back.market).done,0);
}
console.log('成都三档、专属菜品、变脸、无尽六轮与三季轮换检查通过');
