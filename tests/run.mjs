import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
const { Game, restore, buy, claimMilestone, packageNames, WEAPON_COUNT, MAX_SLOTS, BOSS_MAX_HP } = mod;

assert.equal(WEAPON_COUNT, 8);
assert.equal(MAX_SLOTS, 4);
assert.equal(BOSS_MAX_HP, 6500);

// 2. 存档读写与局外改造测试（兼容旧版 4 格图鉴并扩展为 8 格）
const badSave = restore('not-json');
assert.equal(badSave.book.length, 8);
assert.deepEqual(badSave.mods, [0, 0, 0, 0]);

const save = restore(JSON.stringify({ coins: 240, mods: [0, 0, 0, 0], book: [true] }));
assert.equal(save.coins, 240);
assert.equal(save.book[0], true);
assert.equal(save.book[7], false);
assert.equal(buy(save, 0), true); // Lv.0 -> Lv.1 低门槛花 30
assert.equal(save.coins, 210);
assert.equal(save.mods[0], 1);
assert.equal(buy(save, 0), true); // Lv.1 -> Lv.2 花 80
assert.equal(save.coins, 130);
assert.equal(buy(save, 0), false); // 剩余 130 不够升 Lv.3 (150)

// 3. 基础投喂、掉落、升级三选一与超武进化解锁图鉴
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
assert.equal(g.loot.items.length, 2); // 经验球 + 金币
assert.equal(g.heat, 2);

// 升级与超武进化（8 武器体系下，进化 ID 为 16..23）
g.weapons[0] = 5;
g.passives[0] = 1;
g.xp = g.need;
g.offer();
assert.equal(g.choices.length, 3);
assert.ok(g.choices.includes(16), '满级主菜配对应调料必出招牌套餐进化');
g.choose(16);
assert.equal(g.weapons[0], 6);
assert.equal(s2.book[0], true);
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

// 5. 新增 4 把地方名菜机制测试：烤冷面回旋镖 / 工夫茶高压水柱 / 臭豆腐冲击波与易伤 / 糖画甜党暴击
// 5a. 铁板烤冷面铲（回旋镖）
const gNoodle = new Game(restore(null));
gNoodle.weapons = [0, 0, 0, 0, 6, 0, 0, 0];
const nTarget = gNoodle.spawn(0, 0, 0);
nTarget.x = 180;
nTarget.y = 0;
nTarget.hp = 500;
for (let s = 0; s < 30; s++) gNoodle.tick(0.05, 0, 0);
assert.ok(gNoodle.output[4] > 0, '铁板烤冷面回旋镖应对路径上的食客造成投喂');

// 5b. 长嘴壶工夫茶（穿透茶柱 + 超武对精英/Boss 额外 +40%）
const gTea = new Game(restore(null));
gTea.weapons = [0, 0, 0, 0, 0, 6, 0, 0];
const bossTarget = gTea.spawn(7, 0, 0);
bossTarget.x = 220;
bossTarget.y = 0;
gTea.tick(0.05, 0, 0);
gTea.tick(0.05, 0, 0);
assert.ok(gTea.output[5] > 0, '长嘴壶工夫茶应对直线上的 Boss 造成投喂');

// 5c. 臭豆腐螺蛳粉（贴身香气冲击波 + 击退 + 超武易伤）
const gTofu = new Game(restore(null));
gTofu.weapons = [0, 0, 0, 0, 0, 0, 6, 0];
const nearGuest = gTofu.spawn(0, 0, 0);
nearGuest.x = 80;
nearGuest.y = 0;
nearGuest.hp = 500;
gTofu.tick(0.05, 0, 0);
assert.ok(gTofu.output[6] > 0, '臭豆腐螺蛳粉冲击波应对周围食客造成投喂');
assert.ok(nearGuest.x > 110, '臭豆腐螺蛳粉应强力击退周围食客');
assert.ok(nearGuest.fragile > 0, '超武十里飘香核爆碗应附加真香易伤');

// 5d. 糖画转盘（召唤寻敌 + 对甜党打卡拍客触发 2 倍对味暴击）
const gSugar = new Game(restore(null));
gSugar.weapons = [0, 0, 0, 0, 0, 0, 0, 6];
const selfie = gSugar.spawn(2, 0, 0); // c_selfie (sweet)
selfie.x = 120;
selfie.y = 0;
selfie.hp = 500;
for (let s = 0; s < 20; s++) gSugar.tick(0.05, 0, 0);
assert.ok(gSugar.output[7] > 0, '糖画转盘召唤物应自动寻敌投喂');
assert.ok(
  gSugar.texts.items.some((t) => t.label === '对味！'),
  '糖画甜味命中打卡拍客应触发「对味！」暴击'
);

// 6. 锅气 Fever 爆单与金币双倍
const gFever = new Game(restore(null));
gFever.heat = 98;
const w1 = gFever.spawn(0, 0, 0);
gFever.hit(w1, 0, 999);
assert.ok(gFever.fever > 0, '锅气满 100 应触发 Fever');
assert.equal(gFever.bursts, 1);
const w2 = gFever.spawn(0, 0, 0);
gFever.hit(w2, 0, 999);
const feverCoins = gFever.loot.items.filter((x) => x.kind === 1).map((x) => x.power);
assert.ok(feverCoins.includes(4), 'Fever 期间金币掉落应翻倍');

// 7. 流浪橘猫彩蛋与全屏吸物
const gCat = new Game(restore(null));
const cat = gCat.spawn(6, 0, 0);
gCat.hit(cat, 0, 999);
assert.equal(gCat.gotCat, true);
assert.equal(gCat.cat, 20);
const farCoin = gCat.loot.add(1, 500, 0);
farCoin.power = 10;
gCat.tick(0.05, 0, 0);
assert.equal(farCoin.wait, 1, '橘猫跟随期间应全屏吸附掉落物');

// 8. 怕辣星人喷火乱窜（确定性验证）
const origRand = Math.random;
Math.random = () => 0.1;
try {
  const gMild = new Game(restore(null));
  const mild = gMild.spawn(3, 0, 0);
  gMild.hit(mild, 0, 10);
  assert.ok(mild.fire > 0, '怕辣星人被辣味命中应触发喷火乱窜');
} finally {
  Math.random = origRand;
}

// 9. 井盖机制（45 秒刷新，踩上触发 hot）
const gVent = new Game(restore(null));
gVent.time = 44.95;
gVent.tick(0.1, 0, 0);
assert.equal(gVent.vents.length, 2, '45 秒应刷新 2 个热辣蒸汽井盖');
gVent.player.x = gVent.vents[0].x;
gVent.player.y = gVent.vents[0].y;
gVent.tick(0.05, 0, 0);
assert.equal(gVent.hot, true, '踩在井盖上应获得增益状态');

// 10. Boss 登场（330 秒）与喂饱通关、结算称号
const gBoss = new Game(restore(null));
gBoss.time = 329.95;
gBoss.tick(0.1, 0, 0);
assert.ok(gBoss.boss, '330 秒应刷新关底 Boss');
gBoss.hit(gBoss.boss, 0, 99999);
assert.equal(gBoss.result, '夜市销冠');
assert.ok(gBoss.title.length > 0);

// 11. 爆单崩溃与到点打烊
const gLose = new Game(restore(null));
gLose.hp = 1;
const killer = gLose.spawn(0, 0, 0);
killer.x = 0;
killer.y = 0;
gLose.tick(0.05, 0, 0);
assert.equal(gLose.result, '爆单崩溃');

const gTime = new Game(restore(null));
gTime.time = 359.98;
gTime.tick(0.05, 0, 0);
assert.equal(gTime.result, '到点打烊');

// 11.5 新爽感机制：开局 8 人热场、连击、三阶海克斯（白银/黄金/棱彩）、刷新、音效事件与磁铁
const events = [];
const gFun = new Game(restore(null), (ev) => events.push(ev));
gFun.tick(0.05, 0, 0);
assert.ok(gFun.guests.items.length >= 6, '开局第一帧应刷出热场食客群');
// 验证开局节奏：1 级烤串不会一击秒杀普通打工人，且经验曲线阶梯递增防止 1 秒升 1 级
assert.equal(gFun.need, 35);
const probe = gFun.spawn(0, 0, 0);
gFun.hit(probe, 0, 15);
assert.ok(probe.hp > 0, '1 级普攻不应一击秒杀基础食客');
gFun.time = 1.98;
gFun.tick(0.05, 0, 0);
assert.ok(gFun.tauntTime > 0 && gFun.tauntBanner.length > 0, '2 秒应触发毒舌博主开局挑衅横幅');
gFun.xp = gFun.need;
gFun.offer();
assert.ok(
  events.some((e) => String(e).startsWith('hex_reveal_')),
  '弹出海克斯应触发对应品质出现音效'
);
assert.equal(gFun.rerolls, 2);
assert.equal(gFun.reroll(), true);
assert.equal(gFun.rerolls, 1);
assert.ok(events.includes('hex_reroll'), '刷新应触发刷新音效');
// 分别验证白银(27)、黄金(31)、棱彩(35)海克斯选择与音效
gFun.choices = [27, 31, 35];
assert.equal(gFun.tierOf(27), 'silver');
assert.equal(gFun.tierOf(31), 'gold');
assert.equal(gFun.tierOf(35), 'prism');
gFun.choose(35);
assert.equal(gFun.hexes[8], true, '应可选择棱彩海克斯');
assert.ok(events.includes('hex_select_prism'), '选择棱彩海克斯应触发棱彩锁定音效');
// 拾取经验、金币、磁铁应触发对应拾取音效
gFun.loot.add(0, 0, 0).power = 5;
gFun.loot.add(1, 0, 0).power = 5;
gFun.loot.add(3, 0, 0);
const distantXp = gFun.loot.add(0, 600, 0);
distantXp.power = 10;
gFun.tick(0.05, 0, 0);
assert.ok(gFun.magnet > 0, '拾取磁铁应触发全屏吸物');
assert.equal(distantXp.wait, 1, '磁铁期间应吸附远处掉落物');
assert.ok(events.includes('pickup_xp') && events.includes('pickup_coin') && events.includes('pickup_magnet'));

// 11.6 数值平衡与长线留存体检：
// - 里程碑领奖与防重复领取
const sMile = restore(JSON.stringify({ coins: 10, totalFed: 55, totalBursts: 2 }));
assert.equal(claimMilestone(sMile, 0), true, '累计喂饱 50 人应可领取 50 金币里程碑');
assert.equal(sMile.coins, 60);
assert.equal(claimMilestone(sMile, 0), false, '同一里程碑不可重复领取');

// - 固定里程碑海克斯专场（Lv.2 全白银海克斯）与普通级智能保底（Lv.3 必含已装备主菜或搭档调料）
const gDraft = new Game(restore(null));
gDraft.xp = gDraft.need;
gDraft.offer(); // Lv.2 白银海克斯专场
assert.ok(gDraft.choices.every((c) => c >= 27 && c <= 30), 'Lv.2 应触发纯白银海克斯专场');
gDraft.choose(gDraft.choices[0]);
gDraft.xp = gDraft.need;
gDraft.offer(); // Lv.3 普通升级应保底至少 1 张已有主菜(0)或搭档调料(8)
assert.ok(
  gDraft.choices.includes(0) || gDraft.choices.includes(8),
  '普通升级应保底出现已有主菜升级或其搭档调料，防止卡池稀释'
);

// - 8 把主武器 1 级实测体检：3 秒模拟对近身靶标均有稳定输出，无零输出或刮痧武器
const outputs = [];
for (let w = 0; w < WEAPON_COUNT; w++) {
  const gw = new Game(restore(null), () => {}, () => {}, () => {}, w);
  gw.seeded = true;
  const dummy = gw.spawn(5, 0, 0);
  dummy.x = 92;
  dummy.y = 0;
  dummy.hp = 5000;
  for (let s = 0; s < 60; s++) {
    dummy.x = 92;
    dummy.y = 0;
    gw.tick(0.05, 0, 0);
  }
  outputs.push(Math.round(gw.output[w]));
  assert.ok(gw.output[w] >= 25, `主武器 ${w} 在 Lv.1 3秒输出过低 (${gw.output[w]})`);
}

// 12. 工程红线守卫：严禁 Box2D、严禁外部 CDN 链接、严禁残留系统 Emoji 图标、校验全部贴图存在
const emojiPat = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const spriteRefPat = /\.\/sprites\/[a-zA-Z0-9_./-]+\.(?:png|jpg)/g;
for (const file of ['assets/scripts/game.ts', 'assets/scripts/polish.ts', 'web.ts', 'assets/scripts/NightMarket.ts']) {
  const src = readFileSync(file, 'utf8');
  assert.ok(!/box2d/i.test(src), `${file} 不允许引入 Box2D 物理引擎`);
  assert.ok(!/https?:\/\//i.test(src), `${file} 不允许硬编码外部网络链接，需保持纯离线可运行`);
  assert.ok(!emojiPat.test(src), `${file} 禁止使用系统 Emoji 图标，请改用 assets/resources/sprites/icons/ 下的手绘 PNG 贴图`);
  for (const ref of src.match(spriteRefPat) ?? []) {
    const diskPath = `assets/resources/${ref.slice(2)}`;
    assert.ok(existsSync(diskPath), `${file} 引用的贴图不存在: ${diskPath}`);
  }
}

console.log('全部单元测试（含8把地方名菜、4槽位守卫与工程红线）通过！');
