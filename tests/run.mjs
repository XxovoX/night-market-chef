import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { build } from 'esbuild';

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
  ARENA_MIN_Y,
  ARENA_MAX_Y,
  CITY_CHAPTERS,
  CURRENT_CITY,
  HEX_AUGMENTS,
} = mod;

assert.equal(WEAPON_COUNT, 8);
assert.equal(MAX_SLOTS, 4);
assert.equal(MAX_WEAPON_LV, 5);
assert.equal(MAX_MOD_LEVEL, 8);
assert.equal(BOSS_MAX_HP, 18000);
assert.equal(BOSS_SPAWN_TIME, 300);

// 2. 存档读写与 6x8 局外改造测试（兼容旧版 4 项存档自动补齐 6 项）
const badSave = restore('not-json');
assert.equal(badSave.book.length, 8);
assert.deepEqual(badSave.mods, [0, 0, 0, 0, 0, 0]);
assert.deepEqual(badSave.clears, [false, false, false]);

const save = restore(JSON.stringify({ coins: 240, mods: [0, 0, 0, 0], book: [true] }));
assert.equal(save.coins, 240);
assert.equal(save.mods.length, 6);
assert.equal(save.book[0], true);
assert.equal(save.book[7], false);
assert.equal(buy(save, 0), true); // Lv.0 -> Lv.1 花 40
assert.equal(save.coins, 200);
assert.equal(save.mods[0], 1);
assert.equal(buy(save, 0), true); // Lv.1 -> Lv.2 花 80
assert.equal(save.coins, 120);
assert.equal(buy(save, 0), false); // 剩余 120 不够升 Lv.3 (140)
assert.equal(buy(save, 5), true); // 第 6 项旺火炉芯 Lv.0 -> Lv.1 花 40
assert.equal(save.mods[5], 1);
assert.equal(spentModCoins(save), 160, '已花改造金币统计应为 40+80+40=160');
const refunded = refundMods(save);
assert.equal(refunded, 160, '无损退回改造应 100% 返还已花金币');
assert.equal(save.coins, 240, '退回后金币应完全还原为初始 240');
assert.deepEqual(save.mods, [0, 0, 0, 0, 0, 0], '退回后全部改造等级应清零');
assert.equal(refundMods(save), 0, '无改造时再次退回应返回 0');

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
function simDps(w, lv, isBoss = false) {
  const gw = new Game(restore(null), () => {}, () => {}, () => {}, w, 0);
  gw.seeded = true;
  gw.spawnIn = 999; // 单靶木桩测试不混入波次刷怪
  gw.weapons[w] = lv;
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
for (let w = 0; w < WEAPON_COUNT; w++) {
  const dps1 = simDps(w, 1);
  const dpsMax = simDps(w, MAX_WEAPON_LV);
  const dps6 = simDps(w, 6);
  const dps6Boss = simDps(w, 6, true);
  if (AOE_WEAPONS.has(w)) {
    assert.ok(dps1 >= 7 && dps1 <= 36, `AOE 武器 ${w} Lv.1 单体过高或过低: ${Math.round(dps1)}`);
    assert.ok(dpsMax >= 30 && dpsMax <= 105, `AOE 武器 ${w} Lv.${MAX_WEAPON_LV} 单体应低于狙击武器: ${Math.round(dpsMax)}`);
    assert.ok(dps6 > dpsMax * 1.12, `AOE 武器 ${w} 超武出现进化倒挂: Lv.${MAX_WEAPON_LV}=${Math.round(dpsMax)}, Lv.6=${Math.round(dps6)}`);
    assert.ok(dps6Boss >= 95, `AOE 武器 ${w} 超武对 Boss 输出过低: ${Math.round(dps6Boss)}`);
  } else {
    assert.ok(dps1 >= 15 && dps1 <= 48, `单体武器 ${w} Lv.1 DPS 失衡: ${Math.round(dps1)}`);
    assert.ok(dpsMax >= 90 && dpsMax <= 190, `单体武器 ${w} Lv.${MAX_WEAPON_LV} 满级 DPS 失衡: ${Math.round(dpsMax)}`);
    assert.ok(dps6 > dpsMax * 1.12, `单体武器 ${w} 超武出现进化倒挂: Lv.${MAX_WEAPON_LV}=${Math.round(dpsMax)}, Lv.6=${Math.round(dps6)}`);
    assert.ok(dps6Boss >= 165, `单体武器 ${w} 超武对 Boss 输出过低: ${Math.round(dps6Boss)}`);
  }

  // 严禁满改造 Lv.1 单次攻击一击秒杀基础怪（大学生 38 HP / 打工人 48 HP）
  const gOne = new Game(restore(JSON.stringify(maxMetaSave)), () => {}, () => {}, () => {}, w, 0);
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

// 5.5 群体推挤分离（Crowd Separation）与菜品化学反应（麻辣毒爆）验证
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
eA.fragile = 3;
gChem.hit(eA, 0, 20);
assert.ok(
  gChem.texts.items.some((t) => t.label === '麻辣毒爆！'),
  '烤串命中带易伤食客应触发「麻辣毒爆！」菜品化学反应'
);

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
const dashed = gDash.dash(1, 0);
assert.equal(dashed, true, '颠勺滑步应成功触发');
assert.ok(gDash.player.x > 100, '颠勺滑步应朝输入方向突进');
assert.equal(gDash.perfectCount, 1, '穿过辣油桶应触发完美颠勺');
assert.ok(gDash.perfectBuff > 0, '完美颠勺应赋予攻速爆发增益');
assert.ok(gDash.dashCd <= gDash.dashMaxCd * 0.51, '完美颠勺应返还 50% 冷却');

// 7. 三大菜系羁绊 & 海克斯智能标签去废卡验证
const gSyn = new Game(restore(null), () => {}, () => {}, () => {}, 1, 0); // 小笼包（非辣味）
assert.equal(gSyn.synergyCount('spicy'), 0);
gSyn.weapons = [0, 1, 0, 1, 0, 1, 0, 0]; // 3 鲜香汤饮
assert.equal(gSyn.synergyLevel('fresh'), 3, '装备 3 把鲜香主菜应激活 3 件套羁绊');
gSyn.hp = gSyn.max;
gSyn.heal(25);
assert.equal(gSyn.shield, 25, '鲜香 3 件套溢出回血应转化为五星好评护盾');

// 无辣味主菜时，Lv.5 黄金专场不应刷出 id=33(加辣不手软)
gSyn.level = 4;
gSyn.xp = gSyn.need;
gSyn.offer();
assert.ok(!gSyn.choices.includes(33), '未装备辣味主菜时不应刷出辣味专属海克斯');

// 8. Boss 300 秒登场、暂停营业倒计时（取消 360 秒强制打烊）与二阶段狂暴
const gBoss = new Game(restore(null));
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
assert.equal(gBoss.bossPhase, 2, 'Boss 血量低于 50% 应进入二阶段直播间狂暴');
assert.ok(gBoss.bossInvuln > 1.0, 'Boss 二阶段转场应有短暂无敌保护防秒杀');
assert.equal(gBoss.spotlights.length, 2, 'Boss 二阶段应刷新 2 道追踪聚光灯');
gBoss.bossInvuln = 0;
gBoss.hit(gBoss.boss, 0, 99999);
assert.equal(gBoss.result, '夜市销冠');

// 9. 突发大单（75s 团建大圆桌 + 165s 神秘美食探子）
const gEvt = new Game(restore(null));
gEvt.time = 74.95;
gEvt.tick(0.1, 0, 0);
assert.ok(gEvt.banquet !== null, '75 秒应触发公司团建包场大圆桌');
gEvt.time = 164.95;
gEvt.tick(0.1, 0, 0);
assert.ok(gEvt.guests.items.some((e) => e.kind === 9), '165 秒应刷新神秘美食探子');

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
assert.equal(hellGuest.hp, 96, '地狱难度血量应为 2.0 倍');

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
const gAfk = new Game(restore(null), () => {}, () => {}, () => {}, 1, 0);
gAfk.time = 65;
gAfk.weapons[1] = MAX_WEAPON_LV;
const startHp = gAfk.hp;
for (let s = 0; s < 360; s++) {
  if (gAfk.choices.length) gAfk.choose(gAfk.choices[0]);
  gAfk.tick(0.05, 0, 0);
}
assert.ok(gAfk.hp < startHp, `1 分钟满级小笼包站桩挂机 18 秒仍未掉血 (${gAfk.hp}/${startHp})，存在无敌挂机漏洞`);
const sMile = restore(JSON.stringify({ coins: 10, totalFed: 55, totalBursts: 2 }));
assert.equal(claimMilestone(sMile, 0), true);
assert.equal(sMile.coins, 60);
assert.equal(claimMilestone(sMile, 0), false);

// 11.4 8 把主菜全量防挂机与开局新手保护红线：前 15 秒原地不动不得直接暴毙；0 改造全程站桩不得存活超过 180 秒
for (let w = 0; w < WEAPON_COUNT; w++) {
  const gZero = new Game(restore(null), () => {}, () => {}, () => {}, w, 0);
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
assert.ok(bossSec >= 18, `双超武击杀 Boss 过快 (${bossSec.toFixed(1)}s < 18s)，存在秒杀风险`);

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
}
const alive180 = gDense.guests.items.filter((e) => e.life > 0 && e.kind < 5).length;
assert.ok(alive180 >= 26, `3 分钟网红打卡潮同屏食客密度过低 (${alive180})`);
const selfie180 = gDense.guests.items.filter((e) => e.life > 0 && e.kind === 2).length;
assert.ok(selfie180 <= 5, `高密度人海下远程打卡拍客过多 (${selfie180})，会造成弹幕地狱`);
const flash180 = gDense.enemyBullets.filter((b) => b.kind === 'flash').length;
assert.ok(flash180 <= 4, `同屏闪光弹幕超出可躲避上限 (${flash180})`);

// 验证颠勺滑步气浪可震碎周围敌方弹幕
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

// 12. 工程红线守卫：严禁 Box2D、严禁外部 CDN 链接、严禁残留系统 Emoji 图标、校验全部贴图存在
const emojiPat = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const spriteRefPat = /\.\/sprites\/[a-zA-Z0-9_./-]+\.(?:png|jpg)/g;
for (const file of ['assets/scripts/game.ts', 'assets/scripts/polish.ts', 'assets/scripts/platform.ts', 'web.ts', 'assets/scripts/NightMarket.ts']) {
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
const webSrc = readFileSync('web.ts', 'utf8');
const gameSrc = readFileSync('assets/scripts/game.ts', 'utf8');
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
assert.ok(CURRENT_CITY.hashtag.includes('美食荒漠') && CURRENT_CITY.menuHook.includes('美食荒漠'), '首站必须保留「杭州美食荒漠」反差梗并反转为追着锅气跑');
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
assert.ok(gameSrc.includes('CURRENT_CITY.bossTauntStart') && gameSrc.includes('CURRENT_CITY.bossTauntPhase2') && gameSrc.includes('CURRENT_CITY.bossIntroLine'), 'Boss 与探店博主的台词必须读取城市章节配置，而非写死通用文案');
assert.ok(webSrc.includes('id="menu-city"') && webSrc.includes('id="book-city-card"') && webSrc.includes('CURRENT_CITY.bossFeedPopup'), '首页站牌、图鉴城市卡与喂服反转文案必须接入城市章节');
assert.ok(!webSrc.includes('plaqueGrad') && !webSrc.includes('propSprites') && webSrc.includes('CURRENT_CITY.victoryTitle'), '西湖湖滨实景图本身已具完整地标与建筑细节，场内不得叠画多余文字木牌或旧摆件贴图，胜利横幅需联动城市章节');
assert.ok(!/^export const CITY_CHAPTERS[\s\S]*id: 'hangzhou'/.test(webSrc), '城市章节数据源应维护在 game.ts 而非 web.ts');

// 17. 后期性能与渲染管线守卫：设备像素点对点画布、动态清晰度、预渲染光晕贴图、视口剔除、遮罩降帧与飘字硬上限
assert.ok(
  webSrc.includes('let renderQuality = 1') && webSrc.includes('const deviceDpr = Math.min(window.devicePixelRatio || 1, 2) * renderQuality'),
  '画布必须按设备物理像素点对点渲染并支持动态清晰度降档'
);
assert.ok(!webSrc.includes('canvas.width = Math.round(VIEW_W * dpr)'), '不得回退到固定 750×dpr 超采样画布造成 3~4 倍像素填充');
assert.ok(
  webSrc.includes('makeRadialTex') && webSrc.includes('warmGlowTex') && webSrc.includes('hotpotPoolTex') && webSrc.includes('xpOrbTex') && webSrc.includes('coinOrbTex'),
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
assert.ok(gPop.texts.items.length <= 41, '关键播报允许在满上限时强制插入');

// 18. 视口剔除正确性、饱腹进度条与双端离场同步守卫
assert.ok(
  webSrc.includes('isTelegraph') && webSrc.includes('padX = isTelegraph ? 460 : 140'),
  'web.ts 屏外蓄力冲锋的骑手与 Boss 必须放宽剔除边距，防止 420px 冲锋预警红线丢失'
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
let audioBytes = 0;
for (const ref of audioRefs) {
  const diskPath = `assets/resources/${ref.slice(2)}`;
  assert.ok(existsSync(diskPath), `离线音频文件缺失: ${diskPath}`);
  audioBytes += statSync(diskPath).size;
}
assert.ok(audioBytes <= 500 * 1024, `离线音频总体积 ${(audioBytes / 1024).toFixed(1)} KB 超出 500 KB 红线`);
assert.ok(webSrc.includes('wheelAngle') && webSrc.includes('stepFrame') && !webSrc.includes('踩上增益'), 'web.ts 必须包含摊车动态车轮、食客 2 帧步态与纯视觉翠绿增益光阵（禁止在地面井盖硬贴说明文字）');

// 验证前 45 秒脚本化高潮：15s 热辣井盖、22s 首只辣油桶、38s 开市吸金磁铁
const gOpen = new Game(restore(null));
gOpen.seeded = true;
gOpen.spawnIn = 999;
gOpen.time = 14.95;
gOpen.tick(0.1, 0, 0);
assert.ok(gOpen.vents.length >= 1, '15 秒应提前触发首波热辣蒸汽井盖');
gOpen.time = 21.95;
gOpen.tick(0.1, 0, 0);
assert.ok(gOpen.guests.items.some((e) => e.kind === 8), '22 秒应刷新首只爆香辣油桶');
gOpen.time = 37.95;
gOpen.tick(0.1, 0, 0);
assert.ok(gOpen.loot.items.some((l) => l.kind === 3), '38 秒应投放首颗吸金大磁铁完成前 45 秒收割高潮');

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
  webSrc.includes('id="starter-overlay"') &&
  webSrc.includes('id="starter-picker-grid"') &&
  webSrc.includes('grid-template-columns:repeat(2,minmax(0,1fr))') &&
  webSrc.includes('.starter-pick{flex:1;min-width:0;min-height:56px') &&
  webSrc.includes('.starter-card{position:relative') &&
  !webSrc.includes('starter-bar') &&
  !webSrc.includes('starter-opt'),
  '主菜数量增长只在独立弹窗双列网格内纵向滚动：首页恒定显示当前所选摘要，不再单行横滑或裁切'
);

// 20. 「复杂留给系统，体验留给用户」UX 守卫：只展示已解锁内容、自动入账、触控热区、统一关闭与反馈
assert.ok(
  !webSrc.includes('starter-lock') && !webSrc.includes('diff-lock') && webSrc.includes('for (const i of unlockedWeapons)'),
  '首页只渲染已解锁主菜与难度，不得再出现灰色锁图标或锁定选项'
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
  webSrc.includes('step-dash') && webSrc.includes('点右下角「颠勺」冲刺') && webSrc.includes('滑动屏幕移动摊车') && webSrc.includes('id="touch-guide-label"'),
  '触屏开局只能出现单条顺序引导：先滑动走位，再指向右下角颠勺冲刺'
);
assert.ok(
  webSrc.includes('锅气爆发 ${game.fever.toFixed(1)}s') && gameSrc.includes('食客胃口 1.45x') && !gameSrc.includes('血量 1.45x'),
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
assert.ok(
  webSrc.indexOf('id="order-dock"') > webSrc.indexOf('id="hud"') &&
    webSrc.indexOf('id="order-dock"') < webSrc.indexOf('id="menu-overlay"'),
  '局内临时订单面板 #order-dock 必须位于 #hud 内部，禁止误放进暂停弹窗导致战斗时不可见'
);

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

// 23. 项目 Agent 骨架防漂移守卫：确保 AGENTS.md 存在、收录全部核心脚本与文档，且引用的路径与关键锚点未过时
assert.ok(existsSync('AGENTS.md'), '项目骨架导航文档 AGENTS.md 必须存在');
const agentsDoc = readFileSync('AGENTS.md', 'utf8');
const scriptFiles = readdirSync('assets/scripts')
  .filter((f) => f.endsWith('.ts'))
  .map((f) => `assets/scripts/${f}`);
for (const requiredPath of [
  ...scriptFiles,
  'web.ts',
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
  [gameSrc, ['CITY_CHAPTERS', 'HEX_AUGMENTS', 'ORDER_OFFERS', 'SYNERGY_INFO', 'SpatialGrid', 'bankRunProgress', 'getDamageReport'], 'assets/scripts/game.ts'],
  [polishSrc, ['FxPool', 'SoundEngine', 'NightMarketBGM', 'AUDIO_FILES'], 'assets/scripts/polish.ts'],
  [platformSrc, ['WX_AD_UNIT_IDS', 'requestReward', 'getCapsuleInsets'], 'assets/scripts/platform.ts'],
  [webSrc, ['CHOICE_META', 'SPICE_DELTA_DESC', 'SPICE_MAX_DESC', 'mountWebGame', 'buildReceiptDataUrl', 'drawOffscreenArrows'], 'web.ts'],
]) {
  for (const sym of symbols) {
    assert.ok(srcText.includes(sym), `${label} 中缺失关键符号 ${sym}，请同步核对 AGENTS.md 骨架`);
  }
}

console.log(`全部 2.0 单元测试（含 8 武器 DPS 平衡守卫、颠勺/羁绊/大单/双阶段Boss/6x8改造退回、工程红线与 UI/UX 守卫、AGENTS 骨架防漂移守卫，${HEX_AUGMENTS.length} 张招牌绝活，离线音频 ${(audioBytes / 1024).toFixed(1)} KB，离线字体 ${(fontBytes / 1024).toFixed(1)} KB）通过！`);
