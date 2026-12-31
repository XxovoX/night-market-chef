import {
  cityMenu, type CityId, pairReaction,
  ADV_SPICE_BASE,
  BRANCH_BASE,
  DIFFICULTIES,
  Game,
  HEX_AUGMENTS,
  MASTERY_BASE,
  MAX_WEAPON_LV,
  MAX_SLOTS,
  WEAPON_COUNT,
  advancedDelta,
  advancedMax,
  advancedSpices,
  hexAffinity,
  spices,
} from '../assets/scripts/game';
import { ADV_SPICE_ICONS, BUFF_ICONS, CHEF_ICONS, DISH_ICONS, MOD_ICONS, SPICE_ICONS, UI_ICONS } from '../assets/scripts/polish';

/** 对外正式名。存档键与离线包文件名仍用 night-market-chef，避免清掉已有进度。 */
export const GAME_TITLE = '真香幸存者';

export function menuGoal(m: { id: number; title: string; target: number }, current: number) {
  // 只省掉进度里已有的目标数，保留「500 万粉」等身份信息。
  const title = m.id === 11 ? '摊主' : m.title.replace(/\s*(\d+)(?: (?:名|道|次|人|位|种|个))?\s*/, (part, n) =>
    Number(n) === m.target ? '' : part);
  return `勋章 · ${title} ${current}/${m.target}`;
}

export const HEX_TITLES = { silver: '白银巧手', gold: '黄金拿手', prism: '棱彩绝活' } as const;

// 原图取样范围，依次为左、上、宽、高。两种渲染方式共用一套裁切位置。
export const CARD_CROP = {
  silver: [0.092, 0.198, 0.849, 0.77],
  gold: [0.043, 0.16, 0.914, 0.835],
  prism: [0.024, 0.07, 0.952, 0.93],
} as const;

export function capacityHint(g: Game) {
  const dishes = g.weapons.filter(Boolean).length;
  const spices = g.passives.filter(Boolean).length;
  const hints: string[] = [];
  if (dishes >= g.weaponSlotMax - 1) hints.push(`主菜 ${dishes}/${g.weaponSlotMax}`);
  if (spices >= MAX_SLOTS - 1) hints.push(`调料 ${spices}/${MAX_SLOTS}`);
  return hints.join(' · ');
}

export const PRIMARY_BUTTON = { top: '#c43d13', bottom: '#ad300e' } as const;

export function recipeLabel(game: Game, id: number) {
  if (game.hasBranch(id, 1) && game.hasBranch(id, 2)) return '双秘方';
  const branch = game.weaponBranch[id];
  return branch ? game.menu.branches[id][branch - 1] : '';
}

export const DISH_SHORT_NAMES = ['烤串', '蒸笼', '火锅', '牛肉丸', '烤冷面', '工夫茶', '臭豆腐', '糖画'];
export const DISH_ROLES = [
  '扇形连射炭火烤串',
  '双笼环绕贴身护体',
  '抛投沸腾红油区域',
  '高弹力连续弹射',
  '直线穿透往返横扫',
  '高压茶柱穿透锁敌',
  '周身香气冲击击退',
  '召唤寻敌糖画小兽',
];
export const DISH_SHORT_ROLES = [
  '扇形连射',
  '环绕护体',
  '红油灼烧',
  '连续弹射',
  '往返横扫',
  '高压穿透',
  '香气击退',
  '寻敌糖兽',
];
export const CHEF_ACTIVE_SHORT = ['颠勺', '爆燃', '茶阵', '猛冲', '糖兵', '铃铛'];
export const DIFF_SHORT = DIFFICULTIES.map(d => ({
  label: d.badge,
  threat: ['两翼夹击', '单骑追拍', '双骑扫拍'][d.id],
  sub: d.coinMul === 1 ? '标准收益' : '金币×' + d.coinMul,
}));

export const DISH_CARD_ROLES = [
  '扇形齐射烤串\n穿透前方食客',
  '环绕护身蒸笼\n轻推普通食客',
  '抛投沸腾红油\n持续范围灼烧',
  '牛肉丸连续弹射\n溅射周围食客',
  '直线回旋冷面\n去程返程双倍',
  '高压工夫茶柱\n远距穿透锁敌',
  '周身香气冲击\n击退并附易伤',
  '糖兽自动寻敌\n减速普通食客',
];

const standard = {
  ...cityMenu({cityId: 'hangzhou'}), icons: DISH_ICONS, short: DISH_SHORT_NAMES,
  roles: DISH_ROLES, brief: DISH_SHORT_ROLES, cards: DISH_CARD_ROLES,
  portrait: './sprites/guest_boss.png',
}
const local = cityMenu({cityId: 'wuhan'})
const wh = {
  ...local,
  icons: [
    './sprites/icons/wh_noodles.png', './sprites/icons/wh_ring.png', './sprites/icons/wh_soup.png',
    './sprites/icons/wh_duck.png', './sprites/icons/wh_doupi.png', './sprites/icons/wh_eggwine.png',
    ...DISH_ICONS.slice(6),
  ],
  short: [...local.dishes.slice(0,6), ...DISH_SHORT_NAMES.slice(6)],
  roles: ['面束穿透缠脚','酥圈环绕护身','落汤减速久煨','弹射叠辣易伤','往返横扫减速','酒花锁敌减速', ...DISH_ROLES.slice(6)],
  brief: ['穿透减速','环绕护体','落汤减速','弹射易伤','回旋横扫','酒花锁敌', ...DISH_SHORT_ROLES.slice(6)],
  cards: [
    '面束扇形穿透\n缠住沿途食客','酥圈环绕护体\n推开近身食客','汤罐落地减速\n持续范围投喂',
    '鸭脖连弹\n第三击起附易伤','豆皮来回横扫\n返程减速','酒花远距穿透\n命中减速', ...DISH_CARD_ROLES.slice(6),
  ],
  portrait: './sprites/wh_master.png',
}
const sichuan = cityMenu({cityId:'chengdu'})
const cd = {
  ...sichuan,
  icons: ['./sprites/icons/cd_0.png','./sprites/icons/cd_1.png','./sprites/icons/cd_2.png','./sprites/icons/cd_3.png',...DISH_ICONS.slice(4)],
  short: [...sichuan.dishes.slice(0,4), ...DISH_SHORT_NAMES.slice(4)],
  roles: ['竹签穿透减速','水饺环绕护体','冒菜落地泼油','三弹擂鼓震退', ...DISH_ROLES.slice(4)],
  brief: ['穿透减速','环绕护体','红油灼烧','弹射震退', ...DISH_SHORT_ROLES.slice(4)],
  cards: ['竹签扇形连发\n穿透减速','水饺环绕\n推开近身食客','抛碗泼油\n持续灼烧','糯米团连弹\n每三弹震退一圈',...DISH_CARD_ROLES.slice(4)],
  portrait: './sprites/cd_master.png',
}
export function menuView(source: { cityId: CityId }) {
  return source.cityId === 'chengdu' ? cd : source.cityId === 'wuhan' ? wh : standard
}

export const SPICE_DELTA_DESC = [
  '全菜冷却\u00A0-8%',
  '投喂范围\u00A0+12%',
  '全菜投喂\u00A0+12%',
  '暴击率\u00A0+8%\n弹速\u00A0+10%',
  '穿透\u00A0+1\n移速\u00A0+5%',
  '暴伤\u00A0+15%\n对Boss\u00A0+15%',
  '锅气\u00A0+20%\n击退\u00A0+18%',
  '拾取\u00A0+18%\n升级回\u00A08\u00A0耐心',
];

export const SPICE_MAX_DESC = [
  '全菜冷却\u00A0-8%\n命中几率回锅气',
  '投喂范围\u00A0+12%\n减速目标\u00A0+15%',
  '全菜投喂\u00A0+12%\n快饱一口喂满',
  '暴击率\u00A0+8%\n弹速\u00A0+10%\n暴击溅射弹丸',
  '穿透\u00A0+1\n移速\u00A0+5%\n主动冷却\u00A0-20%',
  '暴伤\u00A0+15%\n对Boss\u00A0+15%\nBoss暴伤\u00A0+30%',
  '锅气\u00A0+20%\n击退\u00A0+18%\n撞击加\u00A040\u00A0投喂',
  '拾取\u00A0+18%\n升级回\u00A08\u00A0耐心\n拾取短暂提速',
];

// 动态取等级更高的搭档路线，清晰提示升级后是否激活或切换黄金配方。
function partnerBadge(game: Game, i: number, route: 1 | 2) {
  if (!game.weapons[i]) return ''
  const cur1 = game.passives[i] || 0
  const cur2 = game.passives[WEAPON_COUNT + i] || 0
  const nextLv = (route === 1 ? cur1 : cur2) + 1
  const otherLv = route === 1 ? cur2 : cur1
  if (nextLv < otherLv) return ''
  if (otherLv === 0) return menuView(game).short[i] + (game.weapons[i] === 6 ? '黄金配方' : '进化')
  return nextLv > otherLv ? `切${menuView(game).short[i]}金方` : ''
}

export const CHOICE_META = (game: Game, id: number) => {
  const card = game.nightEvent?.cards.find(c => c.id === id);
  if (card) {
    const featured = card.action === 'patrol' || card.action === 'live' || card.action === 'continue';
    const icon = card.icon === 'wheel' ? MOD_ICONS[1] : UI_ICONS[card.icon];
    return { ...card, desc: card.action === 'continue' ? card.desc.replace('探店博主', game.rivalName) : card.desc, icon, tier: featured ? 'gold' as const : 'silver' as const };
  }
  if (id >= MASTERY_BASE && id < MASTERY_BASE + WEAPON_COUNT) {
    const idx = id - MASTERY_BASE;
    const next = (game.weaponMastery[idx] || 0) + 1;
    return {
      icon: menuView(game).icons[idx],
      badge: `大师突破 +${next}`,
      title: game.menu.packageNames[idx],
      desc: '本菜投喂\u00A0+12%\n只强化这道菜',
      tier: 'prism' as const,
    };
  }
  if (id >= BRANCH_BASE && id < BRANCH_BASE + WEAPON_COUNT * 2) {
    const local = id - BRANCH_BASE;
    const weapon = Math.floor(local / 2);
    const branch = local % 2;
    return {
      icon: menuView(game).icons[weapon],
      badge: `${menuView(game).short[weapon]} · ${branch === 0 ? '清场' : '爆发'}`,
      title: game.menu.branches[weapon][branch],
      desc: game.menu.descriptions[weapon][branch],
      tier: 'gold' as const,
    };
  }
  if (id >= ADV_SPICE_BASE && id < ADV_SPICE_BASE + WEAPON_COUNT) {
    const idx = id - ADV_SPICE_BASE;
    const lv = game.passives[WEAPON_COUNT + idx] || 0;
    const next = lv + 1;
    const hitsMax = next >= 3;
    const partner = partnerBadge(game, idx, 2);
    return {
      icon: ADV_SPICE_ICONS[idx],
      badge: hitsMax ? 'Lv.2→满' : lv === 0 ? (partner || '新调料') : partner || `Lv.${lv}→${next}`,
      title: advancedSpices[idx],
      desc: hitsMax ? advancedMax[idx] : advancedDelta[idx] + (partner ? '\n' + game.menu.perks[idx][1] : ''),
      tier: 'silver' as const,
    };
  }
  if (id < WEAPON_COUNT) {
    const lv = game.weapons[id];
    const next = lv + 1;
    let desc = '';
    if (lv === 0) {
      desc = menuView(game).cards[id];
    } else if (game.cityId === 'chengdu' && id < 4) {
      desc = [
        '多一根竹签\n投喂与攻速提升' + (next % 2 ? '' : '\n穿透 +1'),
        next <= 3 ? '水饺 +1 只\n转速与投喂提升' : '转速与投喂提升',
        (next === 3 || next === 5 ? '冒菜 +1 碗' : '红油持续更久') + '\n范围与灼烧提升',
        (next === 4 ? '糯米团 +1 颗' : '投喂与攻速提升') + (next <= 4 ? '\n弹射 +1 次' : ''),
      ][id]
    } else if (game.cityId === 'wuhan' && id < 6) {
      const extra = next === 3 || next === 5
      desc = [
        '多挑一束面\n投喂与攻速提升' + (next % 2 ? '' : '\n穿透 +1'),
        next <= 3 ? '面窝 +1 只\n转速与投喂提升' : '转速加快\n投喂大幅提升',
        (extra ? '多一罐藕汤' : '煨汤时间延长') + '\n范围与投喂提升',
        (next === 4 ? '多一节鸭脖' : '投喂与攻速提升') + (next <= 4 ? '\n弹射 +1 次' : ''),
        (next <= 4 ? '豆皮 +1 张' : '投喂与攻速提升') + '\n豆皮加宽',
        (extra ? '酒花 +1 道' : '持续时间延长') + '\n射程与投喂提升',
      ][id]
    } else if (id === 0) {
      desc = next === 2 || next === 4 ? '齐射\u00A0+1\u00A0根\n穿透\u00A0+1\n投喂与攻速提升' : '齐射\u00A0+1\u00A0根\n投喂与攻速提升';
    } else if (id === 1) {
      const curN = Math.min(5, lv + 2);
      const nextN = Math.min(5, next + 2);
      desc = nextN > curN ? '蒸笼\u00A0+1\u00A0只\n转速与投喂提升' : '转速加快\n投喂大幅提升';
    } else if (id === 2) {
      desc = next === 3 || next === 5 ? '热油锅\u00A0+1\u00A0口\n范围与灼烧提升' : '红油范围扩大\n灼烧与持续提升';
    } else if (id === 3) {
      desc = next === 4 ? '齐发\u00A0+1\u00A0颗\n弹射\u00A0+1\u00A0次' : '弹射\u00A0+1\u00A0次\n投喂与攻速提升';
    } else if (id === 4) {
      desc = lv < 4 ? '冷面\u00A0+1\u00A0张\n面皮加宽' : '面皮大幅加宽\n投喂与攻速提升';
    } else if (id === 5) {
      desc = next === 3 || next === 5 ? '茶柱\u00A0+1\u00A0道\n射程与投喂提升' : '射程与持续提升\n投喂量增加';
    } else if (id === 6) {
      desc = '香气范围扩大\n击退与投喂提升';
    } else {
      const counts = [2, 2, 3, 3, 4];
      const curN = counts[Math.min(4, lv - 1)];
      const nextN = counts[Math.min(4, next - 1)];
      desc = nextN > curN ? '糖兽\u00A0+1\u00A0只\n巡猎与投喂提升' : '糖兽体型加大\n续航与投喂提升';
    }

    const evoTarget = game.hasHex(100) ? 4 : MAX_WEAPON_LV;
    return {
      icon: menuView(game).icons[id],
      badge: lv === 0 ? '新主菜' : next === evoTarget ? `Lv.${lv}→满` : `Lv.${lv}→${next}`,
      title: game.menu.dishes[id],
      desc,
      tier: 'gold' as const,
    };
  }
  if (id < WEAPON_COUNT * 2) {
    const idx = id - WEAPON_COUNT;
    const lv = game.passives[idx];
    const next = lv + 1;
    const hitsMax = next >= 3;
    const partner = partnerBadge(game, idx, 1);
    const badge = hitsMax ? 'Lv.2→满' : lv === 0 ? (partner || '新调料') : partner || `Lv.${lv}→${next}`;
    return {
      icon: SPICE_ICONS[idx],
      badge,
      title: spices[idx],
      desc: hitsMax ? SPICE_MAX_DESC[idx] : SPICE_DELTA_DESC[idx] + (partner ? '\n' + game.menu.perks[idx][0] : ''),
      tier: 'silver' as const,
    };
  }
  if (id < WEAPON_COUNT * 3) {
    const idx = id - WEAPON_COUNT * 2;
    const shortEvo = game.cityId === 'chengdu' && idx < 4 ? [
      '竹签环射\n聚焦首领','双盘溅汁减速\n命中回复耐心','九碗齐沸\n红油连片灼烧','三弹擂鼓震退\n五弹爆香掉金',
    ][idx] : game.cityId === 'wuhan' && idx < 6 ? [
      '环射面束缠脚\n聚焦首领','双圈加力推开\n命中回复耐心','九罐煨汤齐沸\n落地减速更久',
      '弹射叠辣\n第五弹爆香掉金','四张豆皮横扫\n回程高伤减速','三道桂花酒瀑\n对首领 +20%',
    ][idx] : [
      '360°烤串暴雨\n聚焦首领',
      '双环蒸笼减速\n命中回复耐心',
      '九宫格连片沸腾\n高额热油灼烧',
      '五弹爆香掉金币\n单挑往返连弹',
      '巨型面皮全屏扫\n返程高伤灼烧',
      '三道高压茶瀑\n对Boss\u00A0+20%',
      '核爆香气击退\n附带易伤毒雾',
      '三条金龙巡猎\n游走糖丝减速',
    ][idx];
    const isGolden = game.isGoldenPartnerReady(idx);
    return {
      icon: menuView(game).icons[idx],
      badge: isGolden ? '黄金配方' : '招牌套餐',
      title: game.menu.packageNames[idx],
      desc: isGolden ? `${game.goldenText(idx)}\n${shortEvo}` : shortEvo,
      tier: 'prism' as const,
    };
  }
  if (id === WEAPON_COUNT * 3) {
    return { icon: BUFF_ICONS.buff_plum_juice, badge: '补给', title: '冰镇酸梅汤', desc: '立刻恢复\n35\u00A0点耐心', tier: 'silver' as const };
  }
  if (id === WEAPON_COUNT * 3 + 1) {
    return { icon: UI_ICONS.redpacket, badge: '红包', title: '回头客打赏', desc: '立刻获得\n20\u00A0金币', tier: 'gold' as const };
  }
  if (id === WEAPON_COUNT * 3 + 2) {
    return { icon: BUFF_ICONS.buff_wok_ember, badge: '爆发', title: '猛火颠勺', desc: '立刻触发\n8\u00A0秒锅气爆发', tier: 'prism' as const };
  }
  const hex = HEX_AUGMENTS.find((h) => h.id === id);
  const hexIconById: Record<number, string> = {
    27: MOD_ICONS[1], // 轻便小推车
    28: MOD_ICONS[5], // 加量不加价
    29: BUFF_ICONS.buff_plum_juice, // 备用酸梅汤
    30: BUFF_ICONS.buff_wok_ember, // 旺火煤气罐
    31: menuView(game).icons[4], // 铁板重击
    32: UI_ICONS.fire, // 连喂上头
    33: BUFF_ICONS.buff_chili_oil, // 加辣不手软
    34: MOD_ICONS[2], // 旋风吸摊
    35: menuView(game).icons[2], // 吃饱二次爆香
    36: menuView(game).icons[0], // 飞签一分二
    37: SPICE_ICONS[0], // 全街辣味传染
    38: BUFF_ICONS.buff_wok_ember, // 锅气永动机
    39: BUFF_ICONS.buff_iron_lid, // 铁锅热得快
    40: MOD_ICONS[4], // 双灶并炒
    70: menuView(game).icons[0], // 利落透穿
    71: menuView(game).icons[1], // 寒气锁鲜
    72: BUFF_ICONS.buff_chili_oil, // 余温焦香
    73: menuView(game).icons[2], // 滚油烈焰
    74: menuView(game).icons[5], // 冰镇破防
    75: SPICE_ICONS[3], // 暴击火星链
    76: ADV_SPICE_ICONS[2], // 反应扩音
    77: ADV_SPICE_ICONS[6], // 余味留存
    78: ADV_SPICE_ICONS[0], // 焦糖助燃
    79: ADV_SPICE_ICONS[1], // 鲜甜护体
    80: BUFF_ICONS.buff_spice_pack, // 重口加深
    81: ADV_SPICE_ICONS[4], // 见缝插针
    82: BUFF_ICONS.buff_chili_oil, // 滑步带火
    83: ADV_SPICE_ICONS[3], // 空锅赌徒
    84: UI_ICONS.fire, // 夜市爆满狂潮
    85: ADV_SPICE_ICONS[1], // 背水一战
    94: UI_ICONS.ladle, // 宽口大炒勺
    95: MOD_ICONS[4], // 快手切配
    96: SPICE_ICONS[3], // 现磨胡椒粉
    97: BUFF_ICONS.buff_iron_lid, // 保鲜冰袋
    98: MOD_ICONS[0], // 多加一口灶
    99: UI_ICONS.book, // 秘方全开
    100: menuView(game).icons[7], // 满汉全席
    101: CHEF_ICONS[game.characterId] || CHEF_ICONS[0], // 食神分身
    102: ADV_SPICE_ICONS[4], // 猛火颠锅大师
    103: ADV_SPICE_ICONS[2], // 百味炼丹炉
    104: BUFF_ICONS.buff_spice_pack, // 空投补给专线
  };
  const fit = hex ? hexAffinity(hex, game.hexContext()) : 0;
  const tier = hex?.tier ?? 'silver';
  const sameTier = game.hexRound && tier === game.hexTier;
  const tierBadge = hex?.gamble ? '高危博弈'
    : fit >= 2 ? (sameTier ? '契合' : '契合·' + HEX_TITLES[tier].slice(0, 2))
    : sameTier ? '' : HEX_TITLES[tier];
  const rawDesc = hex?.desc || '';
  const fmtDesc = rawDesc
    .replace(' · ', '\n')
    .replace(/ ([+-]?\d)/g, '\u00A0$1')
    .replace(/(\d) ([人根秒点金耐])/g, '$1\u00A0$2');
  return {
    icon: hexIconById[id] || UI_ICONS.fire,
    badge: tierBadge,
    title: hex?.name || '神秘绝活',
    desc: fmtDesc,
    tier,
  };
};

export const formulas = [
  ['spicy', 'stinky', '辣＋臭', '重口核爆'],
  ['spicy', 'fresh', '辣＋鲜', '滚烫蒸汽'],
  ['spicy', 'sweet', '辣＋甜', '焦糖爆燃'],
  ['fresh', 'sweet', '鲜＋甜', '爽口解腻'],
] as const;

export function reactionRows(g: Game) {
  const has = (t: string) => g.weapons.some((lv, i) => lv > 0 && g.menu.tastes[i] === t);
  return formulas.map(
    ([a, b, formula, name]) => (has(a) && has(b) ? '已配齐' : '未配齐') + ' · ' + formula + '  ' + name,
  );
}

export function choiceMark(g: Game, id: number) {
  if (id < WEAPON_COUNT && !g.weapons[id]) {
    const bonds = g.newBonds(id).map(({tag, level}) => g.menu.bonds[tag].name.slice(0, 2) + level);
    const links = bonds.length ? [bonds.join('·') + '件'] : [];
    const reactions: string[] = [];
    const taste = g.menu.tastes[id];
    if (!g.weapons.some((lv, i) => lv && g.menu.tastes[i] === taste)) {
      for (const [a, b, , name] of formulas) {
        const other = a === taste ? b : b === taste ? a : '';
        if (other && pairReaction(taste, other) && g.weapons.some((lv, i) => lv && g.menu.tastes[i] === other))
          reactions.push(name);
      }
    }
    if (reactions.length === 1) links.push(reactions[0]);
    else if (reactions.length > 1) links.push(reactions.map(name => name.slice(-2)).join('·'));
    return links.join('\n');
  }
  const spice =
    id >= 8 && id < 16 ? id - 8 : id >= ADV_SPICE_BASE && id < ADV_SPICE_BASE + 8 ? id - ADV_SPICE_BASE : -1;
  if (spice >= 0 && !g.hasSpiceOfTaste(g.menu.tastes[spice])) {
    let best = -1;
    for (let w = 0; w < 8; w++) {
      const lv = g.weapons[w];
      if (lv >= 3 && lv <= 5 && g.menu.tastes[w] === g.menu.tastes[spice] && (best < 0 || lv > g.weapons[best])) best = w;
    }
    if (best >= 0) return '助' + menuView(g).short[best] + '进化';
  }
  return '';
}

export function recommend(g: Game) {
  if (g.nightEvent || !g.choices.length || !g.firstRun || g.level !== 2 || g.chest) return -1;
  const start = g.starterWeapon;
  const score = (id: number) => {
    if (id === start) return 10;
    if (id === 8 + start || id === ADV_SPICE_BASE + start) return 8;
    if (choiceMark(g, id)) return 6;
    const hex = HEX_AUGMENTS.find((h) => h.id === id);
    return hex ? hexAffinity(hex, g.hexContext()) : 0;
  };
  return g.choices.reduce((a, b) => (score(a) >= score(b) ? a : b));
}
