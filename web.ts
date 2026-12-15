import {
  BOSS_DANMAKU,
  BOSS_SPAWN_TIME,
  DIFFICULTIES,
  Game,
  HEX_AUGMENTS,
  MAX_MOD_LEVEL,
  MAX_WEAPON_LV,
  MILESTONES,
  SYNERGY_INFO,
  Save,
  SynergyId,
  TAU,
  WEAPON_COUNT,
  buy,
  claimMilestone,
  dishes,
  effects,
  lore,
  modCost,
  mods,
  names,
  packageEffects,
  packageNames,
  restore,
  spices,
  starterTraits,
} from './assets/scripts/game';
import { DISH_ICONS, FxPool, MOD_ICONS, NightMarketBGM, SPICE_ICONS, SoundEngine, UI_ICONS } from './assets/scripts/polish';

const ico = (src: string, cls = 'ico') => `<img class="${cls}" src="${src}" alt="" />`;

const STORAGE_KEY = 'night_market_chef_save_v1';
const PREFS_KEY = 'night_market_chef_prefs_v1';
const VIEW_W = 750;

const DISH_SHORT_NAMES = ['烤串', '蒸笼', '火锅', '牛肉丸', '烤冷面', '工夫茶', '臭豆腐', '糖画'];
const SPICE_SHORT_NAMES = ['辣椒面', '陈醋碟', '干辣椒', '沙茶酱', '甜辣酱', '茶宠', '老酸笋', '麦芽糖'];
const DISH_ROLES = [
  '扇形连射炭火烤串',
  '双笼环绕贴身护体',
  '抛投沸腾红油区域',
  '高弹力连续弹射',
  '直线穿透往返横扫',
  '高压茶柱穿透锁敌',
  '周身香气冲击击退',
  '召唤寻敌糖画小兽',
];
const DIFF_SHORT = [
  { label: '普通', sub: '标准收益' },
  { label: '进阶', sub: '金币×1.6' },
  { label: '地狱', sub: '金币×2.4' },
];

interface Prefs {
  starterIdx: number;
  difficultyIdx: number;
  muted: boolean;
}

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}');
    return {
      starterIdx: Math.max(0, Math.min(WEAPON_COUNT - 1, Number(raw?.starterIdx) | 0)),
      difficultyIdx: Math.max(0, Math.min(DIFFICULTIES.length - 1, Number(raw?.difficultyIdx) | 0)),
      muted: raw?.muted === true,
    };
  } catch {
    return { starterIdx: 0, difficultyIdx: 0, muted: false };
  }
}

function persistPrefs(prefs: Prefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略无痕模式或存储满异常
  }
}

function modStatText(idx: number, lv: number): string {
  if (idx === 0) return `投喂伤害 +${lv * 5}%`;
  if (idx === 1) return `移动速度 +${lv * 3}%`;
  if (idx === 2) return `拾取范围 +${lv * 12}%`;
  if (idx === 3) return `耐心上限 +${lv * 15}`;
  if (idx === 4) {
    const rr = (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0);
    return rr > 0 ? `经验 +${lv * 8}% · 刷新 +${rr}` : `经验 +${lv * 8}%`;
  }
  return `爆单阈值 -${lv * 3}`;
}

function loadSave(): Save {
  try {
    return restore(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return restore(null);
  }
}

function persistSave(save: Save) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // 忽略无痕模式或存储满的异常
  }
}

function formatNightClock(sec: number): string {
  const totalMin = 19 * 60 + Math.floor(sec);
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function receiptHeading(result: string): string {
  if (result === '夜市销冠') return '夜市销冠小票';
  if (result === '提前打烊') return '夜市收摊小票';
  return '夜市打烊小票';
}

const SPICE_SHORT_DESC = [
  '冷却 -8%\n满级：焦香回锅气',
  '范围 +12%\n满级：减速增伤15%',
  '伤害 +12%\n满级：残血斩杀',
  '暴击+8% · 弹速+10%\n满级：暴击弹丸',
  '穿透+1 · 移速+5%\n满级：颠勺冷却-20%',
  '暴伤+15% · Boss+15%\n满级：Boss暴伤+30%',
  '锅气+20% · 击退+\n满级：撞击追伤40',
  '拾取+18% · 升级回血\n满级：拾取加速',
];

const CHOICE_META = (game: Game, id: number) => {
  if (id < WEAPON_COUNT) {
    const lv = game.weapons[id];
    const next = lv + 1;
    let desc = '';
    if (lv === 0) {
      desc = DISH_ROLES[id];
    } else if (id === 0) desc = `齐射 ${lv}→${next} 根\n伤害 +20%`;
    else if (id === 1) desc = `蒸笼 ${Math.min(5, lv + 1)}→${Math.min(5, next + 1)} 只\n转速提升`;
    else if (id === 2) desc = next === 3 ? '一次落 2 锅\n范围扩大' : next === 5 ? '一次落 3 锅\n伤害 +22%' : '红油范围扩大\n伤害 +22%';
    else if (id === 3) desc = next === 4 ? '双丸齐发\n弹射 +1 次' : '弹射 +1 次\n弹速飙升';
    else if (id === 4) desc = `${Math.min(4, lv)}→${Math.min(4, next)} 张齐飞\n面皮加大`;
    else if (id === 5) desc = next === 3 ? '双茶柱齐喷\n射程提升' : next === 5 ? '三茶柱横扫\n伤害 +22%' : '茶柱加粗\n伤害 +22%';
    else if (id === 6) desc = '香气圈 +22%\n伤害 +25%';
    else desc = `糖兽 ${Math.min(4, lv)}→${Math.min(4, next)} 只\n移速提升`;

    // 竖卡专用紧凑联动标签（一眼看清进化配对与羁绊）
    const hasPair = game.passives[id] > 0;
    const links: string[] = [];
    if (hasPair && next >= MAX_WEAPON_LV) {
      links.push(`<span class="link-chip evo">${ico(SPICE_ICONS[id], 'ico-xs')} 满级可进化</span>`);
    } else if (hasPair) {
      links.push(`<span class="link-chip match">${ico(SPICE_ICONS[id], 'ico-xs')} 已配齐调料</span>`);
    } else {
      links.push(`<span class="link-chip">${ico(SPICE_ICONS[id], 'ico-xs')} 配${SPICE_SHORT_NAMES[id]}</span>`);
    }
    if (lv === 0) {
      for (const tag of ['spicy', 'fresh', 'street'] as SynergyId[]) {
        if (!SYNERGY_INFO[tag].weapons.includes(id)) continue;
        const after = game.synergyCount(tag) + 1;
        if (after === 2 || after === 3) {
          links.push(`<span class="link-chip syn">${SYNERGY_INFO[tag].name} ${after}件套</span>`);
          break;
        }
      }
    }

    return {
      icon: DISH_ICONS[id],
      badge: lv === 0 ? '新主菜' : `Lv.${lv}→${next}`,
      title: dishes[id],
      desc,
      linkHtml: links.join(''),
      tier: 'gold' as const,
    };
  }
  if (id < WEAPON_COUNT * 2) {
    const idx = id - WEAPON_COUNT;
    const lv = game.passives[idx];
    const hasDish = game.weapons[idx] > 0;
    const dishLv = game.weapons[idx];
    let linkHtml = '';
    if (hasDish && dishLv < 6) {
      const readyText = dishLv >= MAX_WEAPON_LV ? `进化${DISH_SHORT_NAMES[idx]}` : `配${DISH_SHORT_NAMES[idx]}进化`;
      linkHtml = `<span class="link-chip ${dishLv >= MAX_WEAPON_LV ? 'evo' : 'match'}">${ico(DISH_ICONS[idx], 'ico-xs')} ${readyText}</span>`;
    } else if (!hasDish) {
      linkHtml = `<span class="link-chip">${ico(DISH_ICONS[idx], 'ico-xs')} 配${DISH_SHORT_NAMES[idx]}</span>`;
    }
    return {
      icon: SPICE_ICONS[idx],
      badge: lv === 0 ? '调料' : `Lv.${lv}→${lv + 1}`,
      title: spices[idx],
      desc: SPICE_SHORT_DESC[idx] || effects[idx],
      linkHtml,
      tier: 'silver' as const,
    };
  }
  if (id < WEAPON_COUNT * 3) {
    const idx = id - WEAPON_COUNT * 2;
    const shortEvo = [
      '360°烤串暴雨\n击退清屏扫街',
      '双环蒸笼减速\n命中回复耐心',
      '九宫格连片沸腾\n高额热油灼烧',
      '五弹爆香掉金币\n单挑往返连弹',
      '巨型面皮全屏扫\n返程高伤灼烧',
      '三道高压茶瀑\n打Boss +40%',
      '核爆香气击退\n附带易伤毒雾',
      '三条金龙巡猎\n游走糖丝减速',
    ][idx];
    return {
      icon: DISH_ICONS[idx],
      badge: '招牌进化',
      title: packageNames[idx],
      desc: shortEvo,
      linkHtml: `<span class="link-chip evo">${ico(DISH_ICONS[idx], 'ico-xs')}+${ico(SPICE_ICONS[idx], 'ico-xs')} 点亮+2%伤</span>`,
      tier: 'prism' as const,
    };
  }
  if (id === WEAPON_COUNT * 3) {
    return { icon: UI_ICONS.drink, badge: '补给', title: '冰镇酸梅汤', desc: '立刻恢复\n35 点耐心', linkHtml: '', tier: 'silver' as const };
  }
  if (id === WEAPON_COUNT * 3 + 1) {
    return { icon: UI_ICONS.redpacket, badge: '红包', title: '回头客打赏', desc: '立刻获得\n30 金币', linkHtml: '', tier: 'gold' as const };
  }
  if (id === WEAPON_COUNT * 3 + 2) {
    return { icon: UI_ICONS.fire, badge: '爆单', title: '猛火颠勺', desc: '立刻触发\n满街飘香', linkHtml: '', tier: 'prism' as const };
  }
  const hexIdx = HEX_AUGMENTS.findIndex((h) => h.id === id);
  const hex = hexIdx >= 0 ? HEX_AUGMENTS[hexIdx] : undefined;
  // 14 张海克斯强化各自独立图标，同阶零重复
  const hexIcons = [
    MOD_ICONS[1], // 0 轻便小推车
    MOD_ICONS[5], // 1 加量不加价
    UI_ICONS.drink, // 2 备用酸梅汤
    UI_ICONS.fire, // 3 旺火煤气罐
    DISH_ICONS[4], // 4 铁板重击
    UI_ICONS.redpacket, // 5 老顾客回头
    SPICE_ICONS[2], // 6 加辣不手软
    MOD_ICONS[2], // 7 招财猫巡街
    DISH_ICONS[2], // 8 吃饱二次爆香
    DISH_ICONS[0], // 9 飞签一分二
    SPICE_ICONS[0], // 10 全街辣味传染
    UI_ICONS.coin, // 11 爆单永动机
    MOD_ICONS[3], // 12 铁锅热得快
    MOD_ICONS[4], // 13 双灶并炒
  ];
  const tierBadge = hex?.tier === 'prism' ? '棱彩' : hex?.tier === 'gold' ? '黄金' : '白银';
  return {
    icon: hexIcons[hexIdx] || UI_ICONS.fire,
    badge: tierBadge,
    title: hex?.name || '神秘强化',
    desc: (hex?.desc || '').replace(' · ', '\n'),
    linkHtml: '',
    tier: hex?.tier || ('silver' as const),
  };
};

const STYLES = `
:root{
  --bg:#141019;
  --panel:#211828;
  --panel-light:#2c2135;
  --line:#4a3756;
  --warm:#ff8a3d;
  --gold:#ffd65a;
  --red:#ff5c5c;
  --green:#4ade80;
  --text:#fff7ee;
  --muted:#c9b8cf;
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0d0912;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
#app{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#29192b,#0c0810 75%)}
#stage{position:relative;height:100%;aspect-ratio:750/1334;max-width:100vw;max-height:100vh;overflow:hidden;background:#1b1521;box-shadow:0 18px 60px rgba(0,0,0,.65)}
@media (max-aspect-ratio:750/1334){#stage{width:100vw;height:100vh;aspect-ratio:auto}}
canvas{display:block;width:100%;height:100%;touch-action:none}
button{font-family:inherit}
button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;background:rgba(12,8,16,.78);backdrop-filter:blur(6px);z-index:20}
.hidden{display:none!important}

/* 全局轻反馈 Toast（不打断任何操作） */
.toast{position:absolute;left:50%;top:calc(16px + env(safe-area-inset-top, 0px));transform:translateX(-50%) translateY(-10px);z-index:50;pointer-events:none;background:rgba(28,18,36,.95);border:1.5px solid rgba(255,214,90,.65);color:#fff5d6;font-size:12.5px;font-weight:800;padding:7px 14px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.5);opacity:0;transition:opacity .2s,transform .2s;white-space:nowrap}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}

/* 局内贴边 HUD（顶部对标《弹壳特攻队 / 吸血鬼幸存者》醒目贯穿式发光经验条） */
.hud{position:absolute;inset:0;pointer-events:none;z-index:10;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:calc(10px + env(safe-area-inset-bottom, 0px))}
.xp-dock{width:100%;padding-top:env(safe-area-inset-top, 0px);background:rgba(8,12,24,.92);border-bottom:1.5px solid rgba(56,189,248,.48);box-shadow:0 4px 16px rgba(14,165,233,.22);flex-shrink:0}
.xp-strip{position:relative;width:100%;height:20px;background:linear-gradient(180deg,#091224,#0e1b33);overflow:hidden}
.xp-fill{position:relative;height:100%;background:linear-gradient(90deg,#0284c7 0%,#38bdf8 55%,#7dd3fc 100%);box-shadow:0 0 14px rgba(56,189,248,.75),inset 0 2px 0 rgba(255,255,255,.38);transition:width .14s linear}
.xp-strip.near .xp-fill{background:linear-gradient(90deg,#0ea5e9 0%,#38bdf8 45%,#fde047 100%);box-shadow:0 0 18px rgba(253,224,71,.75),inset 0 2px 0 rgba(255,255,255,.55)}
.xp-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 10px;pointer-events:none}
.xp-lv{font-size:11.5px;font-weight:900;color:#fff;letter-spacing:.03em;text-shadow:0 1px 3px rgba(0,0,0,.95);background:rgba(12,24,48,.58);border:1px solid rgba(125,211,252,.55);border-radius:999px;padding:0 7px;line-height:15px}
.xp-num{font-size:11px;font-weight:900;color:#f0f9ff;text-shadow:0 1px 3px rgba(0,0,0,.98);letter-spacing:.02em}
.hud-top{display:flex;flex-direction:column;gap:5px;padding:6px 10px 0}
.hud-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.hud-left-group{display:flex;align-items:center;gap:5px;min-width:0}
.lv-chip{background:linear-gradient(180deg,#38bdf8,#4f46e5);color:#fff;font-size:11px;font-weight:900;padding:3px 7px;border-radius:7px;box-shadow:0 2px 8px rgba(56,189,248,.35);flex-shrink:0}
.pill{background:rgba(18,12,24,.78);border:1px solid rgba(255,214,90,.28);border-radius:999px;padding:3px 8px;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0}
.pill.boss-time{border-color:#ff5e57;background:rgba(68,14,20,.88);color:#ffd6d6}
.hud-actions{display:flex;gap:7px;flex-shrink:0}
.icon-btn{pointer-events:auto;min-width:34px;height:32px;background:rgba(20,14,26,.84);border:1.5px solid rgba(255,255,255,.22);color:var(--text);border-radius:10px;padding:0 9px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .1s,border-color .15s,background .15s}
.icon-btn:hover{border-color:rgba(255,214,90,.55);background:rgba(36,24,46,.92)}
.icon-btn:active{transform:scale(.94)}
.mini-bars{display:grid;grid-template-columns:1.35fr 1fr;gap:6px}
.bar-wrap{position:relative;height:15px;border-radius:999px;background:rgba(12,8,16,.84);border:1px solid rgba(255,255,255,.16);overflow:hidden}
.bar-fill{height:100%;border-radius:999px;transition:width .12s linear}
.bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.95);letter-spacing:.02em}
.boss-bar{height:17px;background:rgba(48,10,16,.92);border-color:#ff5e5e;box-shadow:0 2px 12px rgba(255,70,70,.35)}
.hud-meta-row{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;min-height:0}
.equip-strip{display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:74%}
.equip-cell{position:relative;width:28px;height:28px;border-radius:7px;background:rgba(18,12,24,.78);border:1.5px solid rgba(255,204,102,.58);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.equip-cell.spice{width:25px;height:25px;border-radius:50%;border-color:rgba(147,197,253,.62);background:rgba(16,22,36,.8)}
.equip-cell.evo{border-color:#ffd65a;background:linear-gradient(135deg,rgba(56,189,248,.3),rgba(244,114,182,.32),rgba(255,214,90,.38));box-shadow:0 0 8px rgba(255,214,90,.55)}
.equip-cell img{width:20px;height:20px;object-fit:contain}
.equip-cell.spice img{width:16px;height:16px}
.equip-lv{position:absolute;right:-3px;bottom:-3px;min-width:13px;height:13px;padding:0 2.5px;border-radius:999px;background:#1b1220;border:1px solid #ffd65a;color:#ffe58f;font-size:8.5px;font-weight:900;line-height:11px;text-align:center}
.equip-cell.spice .equip-lv{border-color:#93c5fd;color:#dbeafe}
.equip-cell.evo .equip-lv{background:#ffd65a;color:#261202;border-color:#fff7d6}
.equip-div{width:1px;height:18px;background:rgba(255,255,255,.2);margin:0 2px;flex-shrink:0}
.hud-right-stack{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0}
.synergy-bar{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.syn-pill{font-size:10px;font-weight:900;padding:2px 7px;border-radius:999px;background:rgba(255,123,59,.28);border:1px solid rgba(255,214,90,.65);color:#ffe082}
.combo-badge{background:linear-gradient(90deg,rgba(255,196,54,.92),rgba(255,106,43,.92));color:#240c04;font-weight:900;font-size:13px;font-style:italic;padding:2px 10px;border-radius:999px;box-shadow:0 3px 12px rgba(255,140,40,.4)}
.combo-badge.t2{background:linear-gradient(135deg,#ff9f43,#ff5e57);color:#fff}
.combo-badge.t3{background:linear-gradient(135deg,#ffd65a,#ff6b2b);color:#2b1106;box-shadow:0 0 16px rgba(255,214,90,.75)}
.notice{align-self:center;margin-top:2px;background:linear-gradient(90deg,rgba(255,107,43,.92),rgba(255,176,46,.92));color:#1e0f05;font-weight:900;font-size:12px;padding:4px 12px;border-radius:999px;box-shadow:0 4px 16px rgba(255,120,40,.35)}
.rival-banner{align-self:center;margin-top:2px;max-width:94%;background:rgba(22,12,26,.84);border:1px solid rgba(255,94,87,.78);border-radius:999px;padding:4px 12px 4px 6px;display:flex;align-items:center;gap:7px;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.rival-banner img{width:24px;height:24px;border-radius:50%;background:#3a1929;border:1px solid #ffd65a;object-fit:contain;flex-shrink:0}
.rival-text{font-size:11.5px;line-height:1.25;color:#fff2e2;font-weight:800}
.rival-name{color:#ff8787;margin-right:4px}
.danmaku-bar{position:absolute;top:96px;left:0;right:0;overflow:hidden;pointer-events:none;height:22px}
.danmaku-item{position:absolute;white-space:nowrap;font-size:12.5px;font-weight:900;color:#fff7d6;text-shadow:0 1px 4px rgba(0,0,0,.95)}
.hint-foot{align-self:center;font-size:11.5px;font-weight:700;color:#fff4e2;background:rgba(16,10,22,.68);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:5px 12px;margin-bottom:4px;transition:opacity .45s ease,transform .45s ease}
.hint-foot.fade-out{opacity:0;transform:translateY(8px)}

/* 颠勺滑步主按钮 + 环形冷却环 */
.dash-btn{pointer-events:auto;position:absolute;right:16px;bottom:calc(28px + env(safe-area-inset-bottom, 0px));width:76px;height:76px;border-radius:50%;border:none;background:radial-gradient(circle at 30% 30%,#ff9b42,#c43131);color:#fff7e6;font-weight:900;font-size:15px;box-shadow:0 6px 20px rgba(255,120,40,.48);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;user-select:none;touch-action:none;transition:transform .1s,filter .15s}
.dash-btn:active{transform:scale(.92)}
.dash-btn.cooling{filter:grayscale(.68) brightness(.72);box-shadow:0 2px 8px rgba(0,0,0,.35)}
.dash-ring{position:absolute;inset:-3px;width:82px;height:82px;pointer-events:none;transform:rotate(-90deg)}
.dash-ring-bg{fill:none;stroke:rgba(255,255,255,.22);stroke-width:4}
.dash-ring-fg{fill:none;stroke:#ffd65a;stroke-width:4;stroke-linecap:round;transition:stroke-dashoffset .08s linear}
@keyframes perfectPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(255,224,102,.85),0 6px 24px rgba(255,214,90,.7)}50%{transform:scale(1.08);box-shadow:0 0 0 12px rgba(255,224,102,0),0 6px 28px rgba(255,214,90,.95)}}
.dash-btn.perfect-ready{background:radial-gradient(circle at 30% 30%,#ffe066,#ff6b2b);color:#2a1004;animation:perfectPulse .7s ease-in-out infinite}
.dash-sub{font-size:10.5px;font-weight:800;opacity:.94}

/* 图标尺寸 */
.ico{width:17px;height:17px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-xs{width:13px;height:13px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-sm{width:15px;height:15px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-md{width:21px;height:21px;object-fit:contain;vertical-align:middle;flex-shrink:0}
.ico-lg{width:32px;height:32px;object-fit:contain;vertical-align:middle;flex-shrink:0}

/* 首页 */
.menu-overlay{padding:0!important;justify-content:space-between!important;background:linear-gradient(180deg,rgba(14,10,24,.62) 0%,rgba(14,10,24,.06) 28%,rgba(14,10,24,.08) 60%,rgba(14,10,24,.92) 100%),url('./sprites/home_bg.jpg') center/cover no-repeat!important;backdrop-filter:none!important}
.menu-top{width:100%;padding:calc(14px + env(safe-area-inset-top, 0px)) 16px 0;display:flex;flex-direction:column;align-items:center;gap:10px}
.menu-bar{width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px}
.menu-pill{background:rgba(18,12,28,.78);border:1.5px solid rgba(255,214,110,.5);border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:800;color:#ffeab5;backdrop-filter:blur(4px);box-shadow:0 4px 12px rgba(0,0,0,.35);display:inline-flex;align-items:center;gap:6px}
.menu-pill.clickable{cursor:pointer;transition:transform .1s,border-color .15s,background .15s}
.menu-pill.clickable:hover{border-color:#ffd65a;background:rgba(42,26,48,.88)}
.menu-pill.clickable:active{transform:scale(.96)}
.brand-plaque{padding:10px 26px 9px;border-radius:18px;background:linear-gradient(180deg,rgba(48,18,26,.88),rgba(24,10,18,.92));border:2.5px solid #ffaa4c;box-shadow:0 0 28px rgba(255,126,52,.45),0 8px 20px rgba(0,0,0,.45),inset 0 0 14px rgba(255,196,92,.25);text-align:center}
.brand-title{margin:0;font-size:34px;font-weight:900;letter-spacing:.08em;color:#fff7e6;text-shadow:0 0 14px rgba(255,152,58,.82),0 3px 0 #8a2312}
.brand-sub{margin:3px 0 0;color:#ffdca0;font-size:12px;font-weight:800;letter-spacing:.14em;text-shadow:0 1px 4px rgba(0,0,0,.9)}
.goal-strip{background:rgba(20,11,26,.84);border:1.5px solid rgba(255,196,92,.45);border-radius:12px;padding:7px 12px;font-size:12px;font-weight:800;color:#ffe6a8;text-align:center;backdrop-filter:blur(4px);max-width:94%;display:flex;align-items:center;justify-content:center;gap:8px}
.goal-strip.claimable{border-color:#ffd65a;background:rgba(66,34,14,.92);box-shadow:0 0 18px rgba(255,196,72,.32)}
.claim-btn{border:none;border-radius:999px;padding:4px 11px;font-size:11.5px;font-weight:900;background:linear-gradient(180deg,#ffe066,#f59e0b);color:#261002;cursor:pointer;white-space:nowrap;transition:transform .1s}
.claim-btn:active{transform:scale(.94)}
.menu-dock{width:100%;padding:0 16px calc(18px + env(safe-area-inset-bottom, 0px));display:flex;flex-direction:column;gap:9px}
.diff-bar{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%}
.diff-chip{border:1.5px solid rgba(255,255,255,.16);background:rgba(24,15,28,.82);color:#d9c8d8;border-radius:11px;padding:6px 4px;cursor:pointer;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .1s,border-color .15s,background .15s}
.diff-chip:active{transform:scale(.96)}
.diff-chip.on{border-color:#ffaa4c;background:linear-gradient(180deg,rgba(255,123,59,.36),rgba(196,49,49,.3));color:#fff7e6;box-shadow:0 0 12px rgba(255,130,52,.28)}
.diff-name{font-size:12px;font-weight:900;display:inline-flex;align-items:center;gap:4px}
.diff-sub{font-size:10px;font-weight:700;opacity:.82}
.diff-clear{font-size:9.5px;font-weight:900;background:rgba(74,222,128,.2);color:#86efac;border:1px solid rgba(74,222,128,.45);border-radius:999px;padding:0 5px}
.starter-bar{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.starter-chip{position:relative;background:rgba(20,13,28,.82);border:1.5px solid rgba(255,255,255,.18);border-radius:12px;padding:6px 4px;color:#e6d8ef;font-size:11px;font-weight:800;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;backdrop-filter:blur(4px);transition:transform .1s,border-color .15s,background .15s}
.starter-chip:active{transform:scale(.95)}
.starter-chip.on{border-color:#ffd65a;background:linear-gradient(180deg,rgba(128,54,18,.92),rgba(78,30,14,.92));color:#fff5d6;box-shadow:0 0 16px rgba(255,190,68,.42),inset 0 0 10px rgba(255,214,90,.22)}
.starter-check{position:absolute;top:4px;right:4px;width:7px;height:7px;border-radius:50%;background:#ffd65a;box-shadow:0 0 6px #ffd65a}
.starter-info{background:rgba(20,13,26,.82);border:1px solid rgba(255,214,90,.3);border-radius:11px;padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.starter-info-main{font-size:12px;font-weight:800;color:#fff4dc;line-height:1.35}
.starter-info-trait{font-size:11px;font-weight:800;color:#ffd65a;white-space:nowrap;background:rgba(255,214,90,.12);border:1px solid rgba(255,214,90,.32);padding:2px 7px;border-radius:999px}
.btn{width:100%;border:none;border-radius:15px;padding:13px 16px;font-size:16px;font-weight:900;letter-spacing:.04em;cursor:pointer;transition:transform .1s,filter .15s,border-color .15s,background .15s;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.btn:hover{filter:brightness(1.06)}
.btn:active{transform:scale(.97)}
.btn-primary{background:linear-gradient(180deg,#ffd166,#ff6d2d);color:#260c04;box-shadow:0 5px 0 #9b2c0e,0 12px 24px rgba(255,106,43,.4)}
.btn-secondary{background:rgba(30,21,42,.9);color:#fff4e2;border:1.5px solid rgba(255,214,130,.32);backdrop-filter:blur(4px)}
.btn-ghost{background:transparent;color:#d6c4dc;border:1px solid rgba(255,255,255,.16);padding:10px 14px;font-size:13.5px}
.btn-danger{background:rgba(120,24,32,.32);color:#fca5a5;border:1.5px solid rgba(248,113,113,.45);padding:10px 12px;font-size:13px}
.btn-danger-solid{background:linear-gradient(180deg,#ef4444,#b91c1c);color:#fff;padding:10px 14px;font-size:13.5px}
.btn-row{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.menu-sub-row{margin-top:4px}
.btn-badge{position:relative}
.dot-new{background:#ff4d4f;color:#fff;font-size:10.5px;font-weight:900;padding:1.5px 7px;border-radius:999px;border:1px solid rgba(255,243,219,.75);box-shadow:0 2px 6px rgba(255,77,79,.35);line-height:1.3;flex-shrink:0}
.btn-sub-pill{font-size:11px;font-weight:900;padding:1px 7px;border-radius:999px;background:rgba(255,214,90,.18);color:#ffe49c;border:1px solid rgba(255,214,90,.35)}

/* 通用弹窗（固定头尾 + 暗色自定义滚动条，永不把关闭按钮挤出视口） */
.modal-box{width:100%;max-width:416px;background:var(--panel);border:2px solid var(--line);border-radius:22px;display:flex;flex-direction:column;max-height:86%;overflow:hidden;box-shadow:0 20px 54px rgba(0,0,0,.65)}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 16px 12px;border-bottom:1px solid rgba(255,255,255,.1);flex-shrink:0;background:rgba(26,18,34,.95)}
.modal-head-left{display:flex;align-items:center;gap:8px;min-width:0}
.modal-head-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.modal-title{margin:0;font-size:18px;font-weight:900;color:#fff3d6;white-space:nowrap}
.modal-close{width:32px;height:32px;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#f3e8ff;font-size:19px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,transform .1s}
.modal-close:hover{background:rgba(255,255,255,.16);border-color:rgba(255,214,90,.55)}
.modal-close:active{transform:scale(.92)}
.modal-body{flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:rgba(255,214,90,.35) transparent}
.modal-body::-webkit-scrollbar{width:6px}
.modal-body::-webkit-scrollbar-track{background:transparent}
.modal-body::-webkit-scrollbar-thumb{background:rgba(255,214,90,.32);border-radius:999px}
.modal-body::-webkit-scrollbar-thumb:hover{background:rgba(255,214,90,.52)}
.modal-foot{padding:12px 16px 14px;border-top:1px solid rgba(255,255,255,.1);flex-shrink:0;background:rgba(26,18,34,.95);display:flex;flex-direction:column;gap:8px}

/* 金铲铲 / 云顶之弈 1:1 原味海克斯强化三选一（横向三列竖卡 + 阶位菱形顶冠 + 双层海克斯金属框 + 菱形星芒分割线 + 单卡独立重随） */
@keyframes hexCardIn{from{opacity:0;transform:translateY(22px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes hexSlotFlip{0%{opacity:0;transform:rotateY(-72deg) scale(.92)}100%{opacity:1;transform:rotateY(0) scale(1)}}
@keyframes sheenSweep{0%{transform:translateX(-160%) skewX(-24deg)}35%,100%{transform:translateX(280%) skewX(-24deg)}}
@keyframes prismEdge{0%,100%{box-shadow:0 0 0 2px #7dd3fc,0 12px 28px rgba(168,85,247,.52),inset 0 24px 32px -16px rgba(56,189,248,.28)}50%{box-shadow:0 0 0 2px #f472b6,0 12px 32px rgba(255,214,90,.52),inset 0 24px 34px -16px rgba(244,114,182,.32)}}
#level-overlay{padding:12px 8px!important;background:radial-gradient(circle at 50% 42%,rgba(14,26,44,.76),rgba(5,8,15,.88))!important;backdrop-filter:blur(4px)!important}
.hex-wrap{width:100%;max-width:444px;display:flex;flex-direction:column;align-items:center;gap:14px}
.hex-banner{width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}
.hex-head-line{width:100%;display:flex;align-items:center;justify-content:center;gap:10px}
.hex-wing{flex:1;max-width:86px;height:1.5px;background:linear-gradient(90deg,transparent,rgba(200,155,60,.85));position:relative}
.hex-wing.right{background:linear-gradient(270deg,transparent,rgba(200,155,60,.85))}
.hex-wing::after{content:"";position:absolute;top:-2.5px;right:-3px;width:6px;height:6px;background:#f0d28a;transform:rotate(45deg);box-shadow:0 0 8px #f0d28a}
.hex-wing.right::after{right:auto;left:-3px}
.hex-title{margin:0;font-size:21px;font-weight:900;letter-spacing:.14em;color:#f5ebd6;text-shadow:0 2px 16px rgba(200,155,60,.65);white-space:nowrap}
.hex-sub-row{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}
.hex-lv-tag{font-size:11px;font-weight:900;color:#f0d28a;background:rgba(12,22,36,.85);border:1px solid rgba(200,155,60,.62);padding:2px 9px;border-radius:4px;letter-spacing:.06em}
.hex-loadout{display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:center}
.choice-list{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:stretch}
.hex-col{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
.choice-card{position:relative;overflow:hidden;width:100%;flex:1;min-height:258px;padding:18px 7px 11px;border:none;border-radius:4px;color:#f0e6d2;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;gap:6px;transition:transform .16s ease,filter .18s;animation:hexCardIn .26s cubic-bezier(.22,1,.36,1) both;background:linear-gradient(180deg,#122238 0%,#0a1320 55%,#060b14 100%)}
.hex-col:nth-child(2) .choice-card{animation-delay:.05s}
.hex-col:nth-child(3) .choice-card{animation-delay:.1s}
.choice-card.flipped{animation:hexSlotFlip .3s cubic-bezier(.22,1,.36,1) both!important}
/* 双层海克斯金属内描边 + 顶部能量冠带 */
.choice-card::before{content:"";position:absolute;inset:4px;border:1px solid rgba(159,179,200,.26);border-radius:2px;pointer-events:none;z-index:1}
.choice-card::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:44%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.16),transparent);pointer-events:none;opacity:0}
.choice-card:hover{transform:translateY(-6px);filter:brightness(1.12)}
.choice-card:active{transform:scale(.97)}
.choice-card.tier-silver{box-shadow:0 0 0 1.5px #9fb3c8,0 12px 26px rgba(0,0,0,.64),inset 0 22px 28px -14px rgba(186,214,242,.26)}
.choice-card.tier-gold{background:linear-gradient(180deg,#261e12 0%,#141010 56%,#0a080c 100%);box-shadow:0 0 0 2px #c89b3c,0 12px 28px rgba(200,155,60,.34),inset 0 24px 32px -14px rgba(240,196,86,.34)}
.choice-card.tier-gold::before{border-color:rgba(200,155,60,.36)}
.choice-card.tier-gold::after{opacity:1;animation:sheenSweep 3.8s ease-in-out infinite}
.choice-card.tier-prism{background:linear-gradient(170deg,#201742 0%,#12132e 55%,#1f112c 100%);animation:hexCardIn .26s cubic-bezier(.22,1,.36,1) both,prismEdge 2.6s ease-in-out infinite}
.choice-card.tier-prism::before{border-color:rgba(244,114,182,.42)}
.choice-card.tier-prism::after{opacity:1;background:linear-gradient(90deg,transparent,rgba(125,211,252,.28),rgba(244,114,182,.26),transparent);animation:sheenSweep 2.4s ease-in-out infinite}
.hex-crown{position:absolute;top:0;left:0;right:0;height:3px;z-index:2;background:linear-gradient(90deg,transparent,#dbeafe,transparent)}
.tier-gold .hex-crown{background:linear-gradient(90deg,transparent,#ffe082,transparent)}
.tier-prism .hex-crown{background:linear-gradient(90deg,#38bdf8,#f472b6,#ffe066)}
.hex-gem{position:absolute;top:4px;left:50%;width:9px;height:9px;transform:translateX(-50%) rotate(45deg);z-index:2;background:linear-gradient(135deg,#f8fafc,#94a3b8);box-shadow:0 0 10px rgba(203,213,225,.9);border:1px solid rgba(255,255,255,.7)}
.tier-gold .hex-gem{background:linear-gradient(135deg,#fef08a,#d97706);box-shadow:0 0 12px rgba(250,204,21,.95)}
.tier-prism .hex-gem{background:linear-gradient(135deg,#7dd3fc,#f472b6,#fde047);box-shadow:0 0 14px rgba(244,114,182,.95)}
.choice-badge{position:relative;z-index:2;font-size:10px;font-weight:900;padding:1px 7px;border-radius:3px;letter-spacing:.06em;background:rgba(159,179,200,.14);color:#cbd5e1;border:1px solid rgba(159,179,200,.34)}
.tier-gold .choice-badge{background:rgba(200,155,60,.18);color:#f5d88e;border-color:rgba(200,155,60,.55)}
.tier-prism .choice-badge{background:linear-gradient(90deg,rgba(56,189,248,.3),rgba(244,114,182,.3));color:#fff7d6;border-color:rgba(255,214,120,.72)}
.choice-ico-wrap{position:relative;z-index:2;width:62px;height:62px;display:flex;align-items:center;justify-content:center;margin:3px 0 1px;flex-shrink:0}
.choice-ico-wrap::before{content:"";position:absolute;inset:-4px;border-radius:50%;filter:blur(10px);opacity:.44;pointer-events:none;background:#94a3b8}
.tier-gold .choice-ico-wrap::before{background:#e8b949;opacity:.6}
.tier-prism .choice-ico-wrap::before{background:conic-gradient(#38bdf8,#c084fc,#f472b6,#fde047,#38bdf8);opacity:.82}
.choice-ico{position:relative;width:56px;height:56px;border-radius:50%;border:2px solid #9fb3c8;background:radial-gradient(circle at 50% 35%,rgba(148,163,184,.24),rgba(7,13,22,.96));display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:inset 0 0 0 3px rgba(7,13,22,.9)}
.tier-gold .choice-ico{border-color:#e8b949;background:radial-gradient(circle at 50% 35%,rgba(232,185,73,.3),rgba(18,14,12,.96))}
.tier-prism .choice-ico{border-color:#f0abfc;background:radial-gradient(circle at 50% 35%,rgba(192,132,252,.36),rgba(18,14,34,.96))}
.choice-name{position:relative;z-index:2;font-size:13px;font-weight:900;line-height:1.25;color:#f5ebd6;letter-spacing:.01em}
.tier-gold .choice-name{color:#fde8b2}
.tier-prism .choice-name{color:#fff7e6}
/* 经典云顶/金铲铲菱形星芒分割线 */
.card-rule{position:relative;z-index:2;width:76%;height:1px;margin:1px 0;background:linear-gradient(90deg,transparent,rgba(159,179,200,.62),transparent)}
.card-rule::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%) rotate(45deg);background:#cbd5e1;box-shadow:0 0 6px rgba(203,213,225,.8)}
.tier-gold .card-rule{background:linear-gradient(90deg,transparent,rgba(200,155,60,.82),transparent)}
.tier-gold .card-rule::after{background:#f5d88e;box-shadow:0 0 6px rgba(245,216,142,.9)}
.tier-prism .card-rule{background:linear-gradient(90deg,transparent,#7dd3fc,#f472b6,transparent)}
.tier-prism .card-rule::after{background:#fff5d6;box-shadow:0 0 8px #f472b6}
.choice-desc{position:relative;z-index:2;font-size:11px;color:#b8c7d9;line-height:1.45;font-weight:600;white-space:pre-line;flex:1;display:flex;align-items:center;justify-content:center}
.tier-gold .choice-desc{color:#e2d2b2}
.tier-prism .choice-desc{color:#e7dcfb}
.choice-links{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;margin-top:auto;padding-top:4px}
.link-chip{display:inline-flex;align-items:center;justify-content:center;gap:3px;max-width:100%;font-size:10px;font-weight:800;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.link-chip.match{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.5);color:#bbf7d0}
.link-chip.evo{background:rgba(255,214,90,.22);border-color:rgba(255,214,90,.72);color:#fef08a}
.link-chip.syn{background:rgba(255,138,61,.2);border-color:rgba(255,138,61,.55);color:#fed7aa}
.key-cap{font-size:10px;font-weight:900;min-width:17px;height:17px;padding:0 4px;border-radius:4px;background:rgba(12,18,30,.85);border:1px solid rgba(200,155,60,.45);color:#f0d28a;display:inline-flex;align-items:center;justify-content:center}
.card-key-corner{position:absolute;right:7px;top:7px;z-index:2}
/* 金铲铲原味单卡独立重随按钮（每张卡正下方） */
.slot-reroll-btn{width:100%;padding:6px 6px;border-radius:6px;border:1.5px solid rgba(200,155,60,.52);background:linear-gradient(180deg,#162436,#0c1522);color:#f0d28a;font-size:11.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 4px 12px rgba(0,0,0,.45);transition:transform .1s,border-color .15s,background .15s}
.slot-reroll-btn:hover{border-color:#ffd65a;background:linear-gradient(180deg,#1f334a,#122034);color:#fff5d6}
.slot-reroll-btn:active{transform:scale(.95)}
.slot-reroll-btn svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.reroll-bar{display:flex;align-items:center;justify-content:center;gap:10px}
.reroll-btn{border:1px solid rgba(200,155,60,.45);background:rgba(12,20,32,.86);color:#e6d5b2;border-radius:999px;padding:7px 16px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:transform .1s,border-color .15s,color .15s}
.reroll-btn:hover{border-color:#ffd65a;color:#fff7dc}
.reroll-btn:active{transform:scale(.96)}

/* 改造商店 & 图鉴 */
.shop-item,.book-item{background:var(--panel-light);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.shop-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.shop-pips{display:flex;gap:3px;margin-top:1px}
.shop-pip{width:14px;height:4px;border-radius:999px;background:rgba(255,255,255,.14)}
.shop-pip.on{background:linear-gradient(90deg,#ffd65a,#ff8a3d)}
.shop-stat{font-size:11.5px;color:#d4c4dc;line-height:1.3}
.shop-stat strong{color:#ffd65a}
.buy-btn{border:none;border-radius:12px;padding:9px 12px;min-width:86px;font-size:12.5px;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ffd45a,#f59e0b);color:#261202;white-space:nowrap;transition:transform .1s}
.buy-btn:active{transform:scale(.95)}
.buy-btn:disabled{background:#3c3247;color:#a599b2;cursor:not-allowed}
.buy-btn.maxed{background:rgba(74,222,128,.16);color:#86efac;border:1px solid rgba(74,222,128,.35)}
.danger-zone{margin-top:6px;padding-top:12px;border-top:1px dashed rgba(248,113,113,.28);display:flex;flex-direction:column;gap:8px}
.danger-trigger{align-self:center;background:transparent;border:none;color:rgba(252,165,165,.78);font-size:12px;font-weight:700;padding:4px 10px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.danger-trigger:hover{color:#fca5a5}
.danger-confirm{background:rgba(120,24,32,.26);border:1.5px solid rgba(248,113,113,.45);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;text-align:center}
.danger-confirm-txt{font-size:12px;color:#fecaca;font-weight:700;line-height:1.4}

.book-banner{font-size:12px;color:#ffe6a8;background:rgba(255,214,90,.1);border:1px solid rgba(255,214,90,.28);border-radius:10px;padding:7px 10px;text-align:center;font-weight:700}
.book-item{flex-direction:column;align-items:stretch;gap:6px}
.book-item.locked{opacity:.72;background:rgba(30,22,38,.7)}
.book-head{display:flex;width:100%;justify-content:space-between;align-items:center;gap:8px}
.book-recipe{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11.5px;color:#e5d8ec;background:rgba(16,10,22,.5);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:4px 8px}
.book-effect{font-size:12px;color:#ffe4a3;font-weight:700;line-height:1.45}
.book-lore{font-size:11.5px;color:#c9b8cf;line-height:1.45}

/* 暂停构筑复盘面板 */
.pause-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.pause-stat{background:var(--panel-light);border:1px solid var(--line);border-radius:10px;padding:7px 6px;text-align:center}
.pause-stat-v{font-size:14px;font-weight:900;color:#fff4dc}
.pause-stat-k{font-size:10.5px;color:#c9b8cf;margin-top:2px}
.pause-section-title{font-size:11.5px;font-weight:900;color:#ffd65a;letter-spacing:.05em;margin-top:2px}
.build-list{display:flex;flex-direction:column;gap:6px}
.build-row{background:var(--panel-light);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.build-left{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;color:#fff4dc;min-width:0}
.build-right{font-size:11px;font-weight:700;color:#c9b8cf;white-space:nowrap;display:inline-flex;align-items:center;gap:4px}
.build-right.ready{color:#86efac}
.build-right.evo{color:#ffd65a}
.pause-spice-row{display:flex;flex-wrap:wrap;gap:6px}
.pause-spice-chip{background:rgba(16,22,36,.75);border:1px solid rgba(147,197,253,.4);border-radius:999px;padding:3px 8px;font-size:11px;font-weight:800;color:#dbeafe;display:inline-flex;align-items:center;gap:4px}
.pause-danger-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pause-danger-note{font-size:11px;color:#fca5a5;opacity:.82;text-align:center}

/* 热敏小票 */
.receipt-shell{width:100%;max-width:366px;max-height:94%;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:10px 2px 4px;scrollbar-width:thin;scrollbar-color:rgba(255,214,90,.35) transparent}
.receipt{width:100%;background:#faf5e8;color:#221c18;border-radius:2px;padding:20px 18px 16px;box-shadow:0 18px 46px rgba(0,0,0,.62);font-family:"SF Mono","Menlo","PingFang SC",monospace;position:relative}
.receipt::before,.receipt::after{content:"";position:absolute;left:0;right:0;height:8px;background-size:16px 8px}
.receipt::before{top:-8px;background-image:linear-gradient(135deg,transparent 50%,#faf5e8 50%),linear-gradient(225deg,transparent 50%,#faf5e8 50%)}
.receipt::after{bottom:-8px;background-image:linear-gradient(45deg,transparent 50%,#faf5e8 50%),linear-gradient(315deg,transparent 50%,#faf5e8 50%)}
.receipt h2{margin:0;text-align:center;font-size:20px;letter-spacing:.06em}
.receipt .sub{text-align:center;font-size:11.5px;color:#6e6258;margin:4px 0 8px}
.receipt .sep{border-top:1.5px dashed #9d8f80;margin:8px 0}
.receipt .r-row{display:flex;justify-content:space-between;font-size:13px;margin:5px 0;font-weight:700}
.receipt .r-loadout{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin:6px 0}
.receipt .r-dish-chip{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:800;padding:2px 6px;border-radius:6px;background:rgba(34,28,24,.08);border:1px solid rgba(34,28,24,.18)}
.receipt.black-gold .r-dish-chip{background:rgba(255,214,90,.12);border-color:rgba(255,214,90,.42);color:#fce8b2}
.receipt .r-bonuses{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.receipt .r-bonus-tag{font-size:11px;font-weight:900;padding:2px 8px;border-radius:999px;background:#c9372c;color:#fff8dc}
.receipt.black-gold .r-bonus-tag{background:#ffd65a;color:#24140a}
.receipt .stamp{margin:8px auto;text-align:center;border:2.5px solid #c9372c;color:#c9372c;border-radius:8px;padding:5px 10px;font-weight:900;font-size:14.5px;transform:rotate(-2deg);background:rgba(201,55,44,.06)}
.barcode{height:22px;margin:8px 14px 4px;background:repeating-linear-gradient(90deg,#221c18 0 2px,transparent 2px 5px,#221c18 5px 9px,transparent 9px 11px,#221c18 11px 12px,transparent 12px 15px);opacity:.78}
.receipt.black-gold .barcode{background:repeating-linear-gradient(90deg,#ffd65a 0 2px,transparent 2px 5px,#ffd65a 5px 9px,transparent 9px 11px,#ffd65a 11px 12px,transparent 12px 15px);opacity:.7}
.receipt-actions{width:100%;display:flex;flex-direction:column;gap:8px;margin-top:14px}
.receipt.black-gold{background:linear-gradient(180deg,#1d1720,#120e16);color:#f7e2a8;border:2px solid #ffd65a}
.receipt.black-gold::before{background-image:linear-gradient(135deg,transparent 50%,#1d1720 50%),linear-gradient(225deg,transparent 50%,#1d1720 50%)}
.receipt.black-gold::after{background-image:linear-gradient(45deg,transparent 50%,#120e16 50%),linear-gradient(315deg,transparent 50%,#120e16 50%)}
.receipt.black-gold .sub{color:#d4bc84}
.receipt.black-gold .sep{border-top-color:#8a6d3b}
.receipt.black-gold .stamp{color:#ffd65a;border-color:#ffd65a}
.grade-badge{display:inline-block;padding:2px 9px;border-radius:999px;background:#c9372c;color:#fff8dc;font-weight:900;font-size:12.5px;margin-left:6px;vertical-align:middle}
.receipt.black-gold .grade-badge{background:#ffd65a;color:#24140a}
`;

export function mountWebGame() {
  const styleEl = document.createElement('style');
  styleEl.textContent = STYLES;
  document.head.appendChild(styleEl);

  const app = document.getElementById('app') || document.body;
  app.innerHTML = `
    <div id="stage">
      <canvas id="game-canvas"></canvas>
      <div id="toast" class="toast" role="status" aria-live="polite"></div>

      <div id="hud" class="hud hidden">
        <div>
          <div class="xp-dock">
            <div class="xp-strip" id="xp-strip">
              <div class="xp-fill" id="bar-xp" style="width:0%"></div>
              <div class="xp-overlay">
                <span class="xp-lv" id="txt-lv">Lv.1</span>
                <span class="xp-num" id="txt-xp">经验 0 / 48</span>
                <span style="width:34px"></span>
              </div>
            </div>
          </div>
          <div class="hud-top">
            <div class="hud-row">
              <div class="pill" id="hud-clock">19:00 · 05:00</div>
              <div class="pill" id="hud-stats">喂饱 0 · 0</div>
              <div class="hud-actions">
                <button class="icon-btn" id="btn-mute" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
                <button class="icon-btn" id="btn-pause" type="button" aria-label="暂停游戏" title="暂停游戏">暂停</button>
              </div>
            </div>
            <div class="mini-bars">
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-hp" style="width:100%;background:linear-gradient(90deg,#ff5e57,#ff9f43)"></div>
                <div class="bar-text" id="txt-hp">耐心 100/100</div>
              </div>
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-heat" style="width:0%;background:linear-gradient(90deg,#f59e0b,#ef4444)"></div>
                <div class="bar-text" id="txt-heat">锅气 0%</div>
              </div>
            </div>
            <div class="bar-wrap boss-bar hidden" id="boss-wrap">
              <div class="bar-fill" id="bar-boss" style="width:100%;background:linear-gradient(90deg,#ef4444,#f97316)"></div>
              <div class="bar-text" id="txt-boss">500万粉毒舌探店博主</div>
            </div>
            <div class="hud-meta-row">
              <div class="equip-strip" id="hud-slots"></div>
              <div class="hud-right-stack">
                <div class="synergy-bar" id="hud-synergy"></div>
                <div class="combo-badge hidden" id="hud-combo">10 连喂！</div>
              </div>
            </div>
            <div class="notice hidden" id="hud-notice"></div>
            <div class="rival-banner hidden" id="rival-banner">
              <img src="./sprites/guest_boss.png" alt="" />
              <div class="rival-text"><span class="rival-name">毒舌博主</span><span id="rival-text"></span></div>
            </div>
          </div>
          <div class="danmaku-bar hidden" id="boss-danmaku"></div>
        </div>
        <button class="dash-btn" id="btn-dash" type="button" aria-label="颠勺滑步">
          <svg class="dash-ring" viewBox="0 0 84 84" aria-hidden="true">
            <circle class="dash-ring-bg" cx="42" cy="42" r="39"></circle>
            <circle class="dash-ring-fg" id="dash-ring-fg" cx="42" cy="42" r="39" stroke-dasharray="245.04" stroke-dashoffset="0"></circle>
          </svg>
          <span>颠勺</span>
          <span class="dash-sub" id="dash-sub">就绪</span>
        </button>
        <div class="hint-foot" id="hud-hint">滑动屏幕走位 · 点右下角按钮颠勺滑步</div>
      </div>

      <div id="menu-overlay" class="overlay menu-overlay">
        <div class="menu-top">
          <div class="menu-bar">
            <button class="menu-pill clickable" id="menu-coins" type="button" title="点击去改造小吃车">${ico(UI_ICONS.coin)} 金币 0</button>
            <button class="icon-btn" id="btn-mute-menu" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
          </div>
          <div class="brand-plaque">
            <h1 class="brand-title">夜市颠勺王</h1>
            <p class="brand-sub">今晚 19:00 开市</p>
          </div>
          <div class="goal-strip" id="menu-goal">今晚悬念：500万粉毒舌博主放话砸场，喂服他！</div>
        </div>
        <div class="menu-dock">
          <div class="diff-bar" id="diff-bar"></div>
          <div class="starter-bar" id="starter-bar"></div>
          <div class="starter-info" id="starter-info">
            <div class="starter-info-main" id="starter-desc"></div>
            <div class="starter-info-trait" id="starter-trait"></div>
          </div>
          <button class="btn btn-primary" id="btn-start" type="button">${ico(UI_ICONS.fire, 'ico-md')} 开始出摊</button>
          <div class="btn-row menu-sub-row">
            <button class="btn btn-secondary btn-badge" id="btn-shop" type="button">${ico(UI_ICONS.cart, 'ico-md')} 小吃车改造<span class="dot-new hidden" id="shop-dot">可升级</span></button>
            <button class="btn btn-secondary" id="btn-book" type="button">${ico(UI_ICONS.book, 'ico-md')} 夜市图鉴 <span class="btn-sub-pill" id="menu-book-count">0/8</span></button>
          </div>
        </div>
      </div>

      <div id="level-overlay" class="overlay hidden">
        <div class="hex-wrap">
          <div class="hex-banner">
            <div class="hex-head-line">
              <span class="hex-wing"></span>
              <h2 class="hex-title" id="level-title">选择一个强化</h2>
              <span class="hex-wing right"></span>
            </div>
            <div class="hex-sub-row">
              <span class="hex-lv-tag" id="level-badge">Lv.2</span>
              <div class="hex-loadout" id="level-loadout"></div>
            </div>
          </div>
          <div class="choice-list" id="choice-list"></div>
          <div class="reroll-bar">
            <button class="reroll-btn hidden" id="btn-reroll" type="button">全部重随 · 剩 2 次</button>
          </div>
        </div>
      </div>

      <div id="pause-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">摊位暂歇中</h2>
            <div class="modal-head-right">
              <button class="icon-btn" id="btn-mute-pause" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
              <button class="modal-close" id="btn-close-pause" type="button" aria-label="继续游戏">×</button>
            </div>
          </div>
          <div class="modal-body" id="pause-body">
            <div class="pause-summary">
              <div class="pause-stat"><div class="pause-stat-v" id="ps-time">00:00</div><div class="pause-stat-k">已营业</div></div>
              <div class="pause-stat"><div class="pause-stat-v" id="ps-fed">0 人</div><div class="pause-stat-k">已喂饱</div></div>
              <div class="pause-stat"><div class="pause-stat-v" id="ps-coins">0 金</div><div class="pause-stat-k">本局收入</div></div>
            </div>
            <div class="pause-section-title">当前主菜与进化路线</div>
            <div class="build-list" id="ps-weapons"></div>
            <div class="pause-section-title hidden" id="ps-spices-title">已备调料</div>
            <div class="pause-spice-row hidden" id="ps-spices"></div>
            <div class="pause-section-title hidden" id="ps-syn-title">已激活菜系羁绊</div>
            <div class="build-list hidden" id="ps-synergies"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-primary" id="btn-resume" type="button">继续颠勺</button>
            <button class="btn btn-secondary" id="btn-settle-pause" type="button">提前收摊结算</button>
            <div class="danger-confirm hidden" id="pause-confirm-box">
              <div class="danger-confirm-txt" id="pause-confirm-txt">放弃本局将不结算本局金币，确定吗？</div>
              <div class="btn-row">
                <button class="btn btn-ghost" id="btn-pause-cancel" type="button">取消</button>
                <button class="btn btn-danger-solid" id="btn-pause-confirm" type="button">确认放弃</button>
              </div>
            </div>
            <div id="pause-danger-wrap" style="display:flex;flex-direction:column;gap:5px">
              <div class="pause-danger-row">
                <button class="btn btn-danger" id="btn-restart-pause" type="button">放弃并重开</button>
                <button class="btn btn-danger" id="btn-home-pause" type="button">放弃回首页</button>
              </div>
              <div class="pause-danger-note" id="pause-danger-note">以上两项不结算本局收入</div>
            </div>
          </div>
        </div>
      </div>

      <div id="receipt-overlay" class="overlay hidden">
        <div class="receipt-shell">
          <div class="receipt" id="receipt-card">
            <h2><span id="rc-heading">夜市销冠小票</span><span class="grade-badge" id="rc-grade">S</span></h2>
            <div class="sub" id="rc-sub">营业时刻 19:00 · 夜市单局结算</div>
            <div class="r-bonuses hidden" id="rc-bonuses"></div>
            <div class="sep"></div>
            <div class="r-row"><span>夜市档位</span><span id="rc-diff">夜市试营业</span></div>
            <div class="r-row"><span>营业结果</span><span id="rc-result">-</span></div>
            <div class="r-row"><span>营业时长</span><span id="rc-time">00:00</span></div>
            <div class="r-row"><span>喂饱食客</span><span id="rc-fed">0 人</span></div>
            <div class="r-row"><span>最高连喂</span><span id="rc-combo">0 连</span></div>
            <div class="r-row"><span>完美颠勺</span><span id="rc-perfect">0 次</span></div>
            <div class="r-row"><span>爆单时刻</span><span id="rc-fever">0 次</span></div>
            <div class="r-row"><span>王牌菜品</span><span id="rc-ace">-</span></div>
            <div class="r-row"><span>本局收入</span><span id="rc-coins">0 金币</span></div>
            <div class="sep"></div>
            <div class="r-loadout" id="rc-loadout"></div>
            <div class="stamp" id="rc-title">夜市新锐摊主</div>
            <div class="barcode"></div>
            <div class="sub" id="rc-foot" style="margin-bottom:0">感谢光临 · 欢迎明天继续来吃</div>
          </div>
          <div class="receipt-actions">
            <button class="btn btn-primary" id="btn-again" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再来一摊</button>
            <button class="btn btn-secondary btn-badge hidden" id="btn-upgrade-receipt" type="button">${ico(UI_ICONS.cart, 'ico-md')} 金币够了，去改造摊车<span class="dot-new">可升级</span></button>
            <div class="btn-row">
              <button class="btn btn-secondary" id="btn-save-receipt" type="button">保存小票</button>
              <button class="btn btn-secondary" id="btn-home-receipt" type="button">返回首页</button>
            </div>
          </div>
        </div>
      </div>

      <div id="shop-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <div class="modal-head-left">
              <h2 class="modal-title">小吃车改造</h2>
            </div>
            <div class="modal-head-right">
              <span class="pill" id="shop-coins">${ico(UI_ICONS.coin, 'ico-sm')} 0</span>
              <button class="modal-close" id="btn-close-shop-x" type="button" aria-label="关闭改造弹窗">×</button>
            </div>
          </div>
          <div class="modal-body">
            <div id="shop-list" style="display:flex;flex-direction:column;gap:9px"></div>
            <div class="danger-zone">
              <button class="danger-trigger" id="btn-reset-save" type="button">清空全部存档数据</button>
              <div class="danger-confirm hidden" id="reset-confirm-box">
                <div class="danger-confirm-txt">将清空全部金币、摊车改造与图鉴进度，此操作无法恢复</div>
                <div class="btn-row">
                  <button class="btn btn-ghost" id="btn-reset-cancel" type="button">取消</button>
                  <button class="btn btn-danger-solid" id="btn-reset-confirm" type="button">确认清空</button>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-shop" type="button">完成并返回</button>
          </div>
        </div>
      </div>

      <div id="book-overlay" class="overlay hidden">
        <div class="modal-box">
          <div class="modal-head">
            <div class="modal-head-left">
              <h2 class="modal-title">中华夜市图鉴</h2>
            </div>
            <div class="modal-head-right">
              <span class="pill" id="book-progress">0 / 8</span>
              <button class="modal-close" id="btn-close-book-x" type="button" aria-label="关闭图鉴弹窗">×</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="book-banner" id="book-banner">局内合成招牌套餐即可点亮图鉴，每道永久增伤 +2%</div>
            <div id="book-list" style="display:flex;flex-direction:column;gap:9px"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-book" type="button">返回</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const stage = document.getElementById('stage') as HTMLDivElement;
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const sound = new SoundEngine();
  const fx = new FxPool();
  const bgm = new NightMarketBGM();

  let save = loadSave();
  const prefs = loadPrefs();
  sound.muted = prefs.muted;

  let game: Game | null = null;
  let paused = false;
  let viewH = 1334;
  let lastChoicesKey = '';
  let lastSlotKey = '';
  let choiceUnlockAt = 0;
  let receiptShown = false;
  let steamAccum = 0;
  let starterIdx = prefs.starterIdx;
  let difficultyIdx = prefs.difficultyIdx;
  let runStartBookCount = 0;
  let runStartCleared = false;
  let movedInRun = false;
  let dashedInRun = false;
  let hintDismissed = false;
  let pendingPauseDanger: 'restart' | 'home' | null = null;
  let toastTimer = 0;

  let inputMode: 'touch' | 'keyboard' =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';

  // 预加载手绘美术贴图（离线本地相对路径）
  const loadImg = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  const cartSprite = loadImg('./sprites/cart.png');
  const plazaMap = loadImg('./sprites/plaza_map.jpg');
  const drinkSprite = loadImg('./sprites/icons/ui_drink.png');
  const propSprites = [
    loadImg('./sprites/prop_lamp.png'),
    loadImg('./sprites/prop_lion.png'),
    loadImg('./sprites/prop_tea.png'),
    loadImg('./sprites/prop_pillar.png'),
  ];
  const dishSprites = DISH_ICONS.map((src) => loadImg(src));
  const steamerSprite = dishSprites[1];
  const hotpotSprite = dishSprites[2];
  const beefballSprite = dishSprites[3];
  const noodleSprite = dishSprites[4];
  const dragonSprite = dishSprites[7];
  const catSprite = loadImg('./sprites/guest_cat.png');
  const guestSprites: (HTMLImageElement | null)[] = [
    loadImg('./sprites/guest_worker.png'),
    loadImg('./sprites/guest_student.png'),
    loadImg('./sprites/guest_selfie.png'),
    loadImg('./sprites/guest_mild.png'),
    loadImg('./sprites/guest_rider.png'),
    loadImg('./sprites/guest_elite.png'),
    catSprite,
    loadImg('./sprites/guest_boss.png'),
    loadImg('./sprites/prop_barrel.png'),
  ];

  const keys = new Set<string>();
  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };

  const $ = (id: string) => document.getElementById(id)!;
  const hud = $('hud');
  const menuOverlay = $('menu-overlay');
  const levelOverlay = $('level-overlay');
  const pauseOverlay = $('pause-overlay');
  const receiptOverlay = $('receipt-overlay');
  const shopOverlay = $('shop-overlay');
  const bookOverlay = $('book-overlay');

  function showToast(msg: string) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.classList.remove('show');
    }, 2200);
  }

  function syncMuteButtons() {
    const iconHtml = ico(sound.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn, 'ico');
    const label = sound.muted ? '已静音，点击开启声音' : '声音已开，点击静音';
    for (const id of ['btn-mute', 'btn-mute-menu', 'btn-mute-pause']) {
      const btn = $(id);
      btn.innerHTML = iconHtml;
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
  }

  function toggleMute() {
    sound.muted = !sound.muted;
    prefs.muted = sound.muted;
    persistPrefs(prefs);
    syncMuteButtons();
    showToast(sound.muted ? '已静音' : '已开启音效');
  }

  function setInputMode(mode: 'touch' | 'keyboard') {
    if (inputMode === mode) return;
    inputMode = mode;
    updateHintText();
    if (game && game.choices.length) {
      lastChoicesKey = '';
      updateHud();
    }
  }

  function updateHintText() {
    const el = $('hud-hint');
    el.textContent =
      inputMode === 'keyboard'
        ? 'WASD / 方向键走位 · 空格颠勺滑步 · Esc 暂停'
        : '滑动屏幕走位 · 点右下角按钮颠勺滑步';
  }

  function hasAffordableUpgrade(): boolean {
    return save.mods.some((lv) => lv < MAX_MOD_LEVEL && save.coins >= modCost(lv));
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewH = Math.max(900, Math.round((VIEW_W * rect.height) / Math.max(1, rect.width)));
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game) game.height = viewH;
  }

  function openShop() {
    $('reset-confirm-box').classList.add('hidden');
    $('btn-reset-save').classList.remove('hidden');
    renderShop();
    shopOverlay.classList.remove('hidden');
  }

  function closeShop() {
    shopOverlay.classList.add('hidden');
    $('reset-confirm-box').classList.add('hidden');
    $('btn-reset-save').classList.remove('hidden');
  }

  function openBook() {
    renderBook();
    bookOverlay.classList.remove('hidden');
  }

  function closeBook() {
    bookOverlay.classList.add('hidden');
  }

  function resetPauseConfirm() {
    pendingPauseDanger = null;
    $('pause-confirm-box').classList.add('hidden');
    $('pause-danger-wrap').classList.remove('hidden');
  }

  function openPause() {
    if (!game || game.result || game.choices.length) return;
    paused = true;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    resetPauseConfirm();
    renderPauseBuild();
    pauseOverlay.classList.remove('hidden');
  }

  function closePause() {
    paused = false;
    resetPauseConfirm();
    pauseOverlay.classList.add('hidden');
  }

  function renderPauseBuild() {
    if (!game) return;
    $('ps-time').textContent = formatDuration(game.time + game.overtime);
    $('ps-fed').textContent = `${game.fed} 人`;
    $('ps-coins').textContent = `${game.coins} 金`;
    $('btn-settle-pause').textContent =
      game.coins > 0 ? `提前收摊结算（保留 ${game.coins} 金币）` : '提前收摊结算';

    const wEl = $('ps-weapons');
    wEl.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const lv = game.weapons[i];
      if (!lv) continue;
      const isEvo = lv === 6;
      const hasSpice = game.passives[i] > 0;
      const row = document.createElement('div');
      row.className = 'build-row';
      let rightHtml = '';
      let rightCls = 'build-right';
      if (isEvo) {
        rightCls += ' evo';
        rightHtml = '招牌套餐已成型';
      } else if (hasSpice) {
        rightCls += ' ready';
        rightHtml = `${ico(SPICE_ICONS[i], 'ico-xs')} ${lv >= MAX_WEAPON_LV ? '下级进化' : `已配齐 · Lv.${MAX_WEAPON_LV}进化`}`;
      } else {
        rightHtml = `${ico(SPICE_ICONS[i], 'ico-xs')} 需 ${spices[i]}`;
      }
      row.innerHTML = `
        <div class="build-left">${ico(DISH_ICONS[i], 'ico-md')}<span>${isEvo ? packageNames[i] : dishes[i]}</span><span style="color:#ffd65a;font-size:11px">${isEvo ? 'MAX' : `Lv.${lv}`}</span></div>
        <div class="${rightCls}">${rightHtml}</div>
      `;
      wEl.appendChild(row);
    }

    const pTitle = $('ps-spices-title');
    const pEl = $('ps-spices');
    pEl.innerHTML = '';
    let hasAnySpice = false;
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (!game.passives[i]) continue;
      hasAnySpice = true;
      const chip = document.createElement('span');
      chip.className = 'pause-spice-chip';
      chip.innerHTML = `${ico(SPICE_ICONS[i], 'ico-xs')} ${spices[i]} Lv.${game.passives[i]}`;
      pEl.appendChild(chip);
    }
    pTitle.classList.toggle('hidden', !hasAnySpice);
    pEl.classList.toggle('hidden', !hasAnySpice);

    const sTitle = $('ps-syn-title');
    const sEl = $('ps-synergies');
    sEl.innerHTML = '';
    let hasAnySyn = false;
    for (const tag of ['spicy', 'fresh', 'street'] as SynergyId[]) {
      const lv = game.synergyLevel(tag);
      if (!lv) continue;
      hasAnySyn = true;
      const info = SYNERGY_INFO[tag];
      const row = document.createElement('div');
      row.className = 'build-row';
      row.innerHTML = `
        <div class="build-left"><span class="syn-pill">${info.name} ${lv}件套</span></div>
        <div class="build-right" style="white-space:normal;text-align:right;max-width:66%">${lv >= 3 ? info.desc3 : info.desc2}</div>
      `;
      sEl.appendChild(row);
    }
    sTitle.classList.toggle('hidden', !hasAnySyn);
    sEl.classList.toggle('hidden', !hasAnySyn);

    const noLoss = game.coins === 0 && game.fed < 10;
    $('pause-danger-note').classList.toggle('hidden', noLoss);
  }

  function refreshMenu() {
    $('menu-coins').innerHTML = `${ico(UI_ICONS.coin)} 金币 ${save.coins}`;
    const unlocked = save.book.filter(Boolean).length;
    $('menu-book-count').textContent = `${unlocked}/${WEAPON_COUNT}`;
    const canUpgrade = hasAffordableUpgrade();
    $('shop-dot').classList.toggle('hidden', !canUpgrade);

    // 里程碑目标与一键领奖
    const goalEl = $('menu-goal');
    const readyIdx = MILESTONES.findIndex((m, idx) => !save.claimed[idx] && m.progress(save) >= m.target);
    const nextIdx = MILESTONES.findIndex((m, idx) => !save.claimed[idx]);
    goalEl.classList.toggle('claimable', readyIdx >= 0);
    if (readyIdx >= 0) {
      const m = MILESTONES[readyIdx];
      goalEl.innerHTML = `<span>已达成 · ${m.title}</span><button class="claim-btn" id="btn-claim-goal" type="button">领 ${m.reward} 金币</button>`;
      $('btn-claim-goal').onclick = () => {
        if (claimMilestone(save, readyIdx)) {
          persistSave(save);
          sound.play('pickup_chest');
          showToast(`领取里程碑奖励 +${m.reward} 金币`);
          refreshMenu();
        }
      };
    } else if (nextIdx >= 0) {
      const m = MILESTONES[nextIdx];
      const cur = Math.min(m.target, m.progress(save));
      goalEl.textContent = `目标：${m.title}（${cur}/${m.target} · 奖 ${m.reward} 金币）`;
    } else if (canUpgrade) {
      goalEl.textContent = '金币够了，去「小吃车改造」升级摊车属性';
    } else {
      goalEl.textContent = `已称霸夜市 ${save.wins} 次 · 图鉴永久增伤 +${unlocked * 2}%`;
    }

    // 三档夜市难度选择（完整档位名 + 收益倍率，绝不截断）
    const diffBar = $('diff-bar');
    diffBar.innerHTML = '';
    for (const d of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `diff-chip${difficultyIdx === d.id ? ' on' : ''}`;
      const info = DIFF_SHORT[d.id] || { label: d.badge, sub: '' };
      const clearTag = save.clears[d.id] ? '<span class="diff-clear">已通</span>' : '';
      btn.innerHTML = `<span class="diff-name">${info.label}${clearTag}</span><span class="diff-sub">${info.sub}</span>`;
      btn.title = `${d.name}：${d.desc}`;
      btn.onclick = () => {
        difficultyIdx = d.id;
        prefs.difficultyIdx = d.id;
        persistPrefs(prefs);
        sound.play('hex_hover');
        refreshMenu();
      };
      diffBar.appendChild(btn);
    }

    // 8 把初始主菜自选 + 清晰定位与特质分栏展示
    const bar = $('starter-bar');
    bar.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `starter-chip${starterIdx === i ? ' on' : ''}`;
      const dot = starterIdx === i ? '<span class="starter-check"></span>' : '';
      btn.innerHTML = `${dot}${ico(DISH_ICONS[i], 'ico-lg')}${DISH_SHORT_NAMES[i]}`;
      btn.onclick = () => {
        starterIdx = i;
        prefs.starterIdx = i;
        persistPrefs(prefs);
        sound.play('hex_hover');
        refreshMenu();
      };
      bar.appendChild(btn);
    }
    $('starter-desc').textContent = `${dishes[starterIdx]} · ${DISH_ROLES[starterIdx]}`;
    $('starter-trait').textContent = starterTraits[starterIdx];
  }

  function renderShop() {
    $('shop-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} ${save.coins}`;
    const list = $('shop-list');
    list.innerHTML = '';
    for (let i = 0; i < mods.length; i++) {
      const lv = save.mods[i] || 0;
      const cost = modCost(lv);
      const maxed = lv >= MAX_MOD_LEVEL;
      const lack = Math.max(0, cost - save.coins);
      const pips = Array.from({ length: MAX_MOD_LEVEL }, (_, p) => `<span class="shop-pip${p < lv ? ' on' : ''}"></span>`).join('');
      const statLine = maxed
        ? `当前 <strong>${modStatText(i, lv)}</strong>（已达最高级）`
        : lv === 0
          ? `升至 Lv.1：<strong>${modStatText(i, 1)}</strong>`
          : `${modStatText(i, lv)} → <strong>${modStatText(i, lv + 1)}</strong>`;
      const btnLabel = maxed ? '已满级' : lack > 0 ? `差 ${lack} 金` : `${cost} 金币`;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div class="shop-info">
          <div style="font-weight:900;font-size:14.5px;display:flex;align-items:center;gap:6px">${ico(MOD_ICONS[i] || UI_ICONS.fire, 'ico-md')} ${mods[i]} <span style="color:#ffd65a;font-size:12px">Lv.${lv}/${MAX_MOD_LEVEL}</span></div>
          <div class="shop-pips">${pips}</div>
          <div class="shop-stat">${statLine}</div>
        </div>
        <button class="buy-btn${maxed ? ' maxed' : ''}" type="button" ${maxed || lack > 0 ? 'disabled' : ''}>${btnLabel}</button>
      `;
      const btn = row.querySelector('button')!;
      btn.onclick = () => {
        if (buy(save, i)) {
          persistSave(save);
          sound.play(2);
          showToast(`${mods[i]} 升至 Lv.${save.mods[i]}`);
          renderShop();
          refreshMenu();
        }
      };
      list.appendChild(row);
    }
  }

  function renderBook() {
    const unlocked = save.book.filter(Boolean).length;
    $('book-progress').textContent = `${unlocked} / ${WEAPON_COUNT} · +${unlocked * 2}% 伤`;
    $('book-banner').textContent =
      unlocked >= WEAPON_COUNT
        ? `已集齐全部 ${WEAPON_COUNT} 道招牌套餐 · 全局永久 +${unlocked * 2}% 伤`
        : '合成招牌套餐点亮图鉴 · 每道永久 +2% 伤';
    const list = $('book-list');
    list.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const has = save.book[i];
      const item = document.createElement('div');
      item.className = `book-item${has ? '' : ' locked'}`;
      const recipeHtml = `<div class="book-recipe">${ico(DISH_ICONS[i], 'ico-sm')}<span>${dishes[i]} Lv.${MAX_WEAPON_LV}</span><span style="opacity:.6">+</span>${ico(SPICE_ICONS[i], 'ico-sm')}<span>${spices[i]}</span></div>`;
      if (has) {
        item.innerHTML = `
          <div class="book-head">
            <strong style="font-size:14.5px;display:flex;align-items:center;gap:6px;color:#ffd65a">${ico(DISH_ICONS[i], 'ico-md')} ${packageNames[i]}</strong>
            <span class="diff-clear">已点亮 +2%</span>
          </div>
          ${recipeHtml}
          <div class="book-effect">${packageEffects[i]}</div>
          <div class="book-lore">${lore[i]}</div>
        `;
      } else {
        item.innerHTML = `
          <div class="book-head">
            <strong style="font-size:14px;display:flex;align-items:center;gap:6px;color:#d0c4da">${ico(UI_ICONS.lock, 'ico-sm')} 未解锁招牌套餐</strong>
            <span style="font-size:11px;color:#a89bb4">点亮后 +2% 伤</span>
          </div>
          ${recipeHtml}
        `;
      }
      list.appendChild(item);
    }
  }

  function startRun() {
    sound.unlock();
    save = loadSave();
    runStartBookCount = save.book.filter(Boolean).length;
    runStartCleared = !!save.clears[difficultyIdx];
    game = new Game(
      save,
      (ev) => sound.play(ev),
      () => persistSave(save),
      (kind, x, y, wIdx) => fx.trigger(kind, x, y, wIdx),
      starterIdx,
      difficultyIdx
    );
    game.height = viewH;
    paused = false;
    lastChoicesKey = '';
    lastSlotKey = '';
    choiceUnlockAt = 0;
    receiptShown = false;
    movedInRun = false;
    dashedInRun = false;
    hintDismissed = false;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    keys.clear();
    updateHintText();
    $('hud-hint').classList.remove('fade-out', 'hidden');
    menuOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    bookOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    receiptOverlay.classList.add('hidden');
    levelOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    updateHud();
  }

  function goHome(openShopAfter = false) {
    game = null;
    paused = false;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    hud.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    receiptOverlay.classList.add('hidden');
    levelOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    refreshMenu();
    if (openShopAfter) openShop();
  }

  function downloadReceipt() {
    if (!game) return;
    const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
    const heading = receiptHeading(game.result);
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = 840;
    const g = c.getContext('2d')!;
    g.fillStyle = isBlackGold ? '#17121b' : '#faf5e8';
    g.fillRect(0, 0, c.width, c.height);
    if (isBlackGold) {
      g.strokeStyle = '#ffd65a';
      g.lineWidth = 6;
      g.strokeRect(12, 12, c.width - 24, c.height - 24);
    }
    g.fillStyle = isBlackGold ? '#f7e2a8' : '#221c18';
    g.textAlign = 'center';
    g.font = 'bold 34px "PingFang SC", sans-serif';
    g.fillText(`${heading} [${game.grade}]`, 280, 74);
    g.fillStyle = isBlackGold ? '#d4bc84' : '#6e6258';
    g.font = '18px monospace';
    g.fillText(`营业时刻 ${formatNightClock(game.time)} · 单局结算`, 280, 112);

    g.strokeStyle = isBlackGold ? '#8a6d3b' : '#9d8f80';
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(48, 140);
    g.lineTo(512, 140);
    g.stroke();

    const rows: [string, string][] = [
      ['夜市档位', `${game.diffCfg.name} (${game.diffCfg.badge})`],
      ['营业结果', game.result],
      ['营业时长', formatDuration(game.time + game.overtime)],
      ['喂饱食客', `${game.fed} 人`],
      ['最高连喂', `${game.maxCombo} 连`],
      ['完美颠勺', `${game.perfectCount} 次`],
      ['爆单时刻', `${game.bursts} 次`],
      ['王牌菜品', game.ace],
      ['本局收入', `${game.coins} 金币`],
    ];
    g.setLineDash([]);
    g.font = 'bold 21px "PingFang SC", sans-serif';
    rows.forEach(([k, v], idx) => {
      const y = 192 + idx * 49;
      g.fillStyle = isBlackGold ? '#d4bc84' : '#4e433a';
      g.textAlign = 'left';
      g.fillText(k, 56, y);
      g.fillStyle = isBlackGold ? '#fff4d6' : '#1b1410';
      g.textAlign = 'right';
      g.fillText(v, 504, y);
    });

    g.save();
    g.translate(280, 688);
    g.rotate(-0.04);
    g.strokeStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.lineWidth = 4;
    g.strokeRect(-156, -32, 312, 64);
    g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.textAlign = 'center';
    g.font = 'bold 27px "PingFang SC", sans-serif';
    g.fillText(game.title, 0, 10);
    g.restore();

    g.fillStyle = isBlackGold ? '#d4bc84' : '#7c6f64';
    g.textAlign = 'center';
    g.font = '17px "PingFang SC", sans-serif';
    g.fillText('感谢光临 · 欢迎明天继续来吃', 280, 782);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${heading}-${Date.now()}.png`;
    a.click();

    const btn = $('btn-save-receipt');
    btn.textContent = '已保存小票';
    showToast('热敏小票已保存到本地');
    window.setTimeout(() => {
      btn.textContent = '保存小票';
    }, 2000);
  }

  function requestPauseDanger(action: 'restart' | 'home') {
    if (!game) {
      if (action === 'restart') startRun();
      else goHome();
      return;
    }
    const hasProgress = game.coins > 0 || game.fed >= 10 || game.time >= 15;
    if (!hasProgress) {
      if (action === 'restart') startRun();
      else goHome();
      return;
    }
    pendingPauseDanger = action;
    const actionLabel = action === 'restart' ? '放弃并重开' : '放弃并返回首页';
    $('pause-confirm-txt').textContent =
      game.coins > 0
        ? `当前已赚 ${game.coins} 金币，${actionLabel}将不保留本局收入（点上方「提前收摊结算」可保留金币）`
        : `当前已营业 ${formatDuration(game.time + game.overtime)}，确定要${actionLabel}吗？`;
    $('btn-pause-confirm').textContent = action === 'restart' ? '确认放弃重开' : '确认放弃返回';
    $('pause-danger-wrap').classList.add('hidden');
    $('pause-confirm-box').classList.remove('hidden');
  }

  $('btn-start').onclick = startRun;
  $('btn-again').onclick = startRun;
  $('btn-home-receipt').onclick = () => goHome(false);
  $('btn-upgrade-receipt').onclick = () => goHome(true);
  $('btn-save-receipt').onclick = downloadReceipt;
  $('menu-coins').onclick = openShop;
  $('btn-shop').onclick = openShop;
  $('btn-close-shop').onclick = closeShop;
  $('btn-close-shop-x').onclick = closeShop;
  shopOverlay.addEventListener('click', (e) => {
    if (e.target === shopOverlay) closeShop();
  });

  $('btn-reset-save').onclick = () => {
    $('btn-reset-save').classList.add('hidden');
    const box = $('reset-confirm-box');
    box.classList.remove('hidden');
    window.requestAnimationFrame(() => {
      box.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  };
  $('btn-reset-cancel').onclick = () => {
    $('reset-confirm-box').classList.add('hidden');
    $('btn-reset-save').classList.remove('hidden');
  };
  $('btn-reset-confirm').onclick = () => {
    save = restore(null);
    persistSave(save);
    $('reset-confirm-box').classList.add('hidden');
    $('btn-reset-save').classList.remove('hidden');
    renderShop();
    refreshMenu();
    showToast('已清空全部存档数据');
  };

  $('btn-book').onclick = openBook;
  $('btn-close-book').onclick = closeBook;
  $('btn-close-book-x').onclick = closeBook;
  bookOverlay.addEventListener('click', (e) => {
    if (e.target === bookOverlay) closeBook();
  });
  // 桌面宽屏点击舞台两侧暗区同样可关闭改造/图鉴弹窗
  app.addEventListener('click', (e) => {
    if (e.target !== app) return;
    if (!shopOverlay.classList.contains('hidden')) closeShop();
    else if (!bookOverlay.classList.contains('hidden')) closeBook();
  });

  $('btn-mute').onclick = toggleMute;
  $('btn-mute-menu').onclick = toggleMute;
  $('btn-mute-pause').onclick = toggleMute;
  $('btn-pause').onclick = openPause;
  $('btn-resume').onclick = closePause;
  $('btn-close-pause').onclick = closePause;
  $('btn-restart-pause').onclick = () => requestPauseDanger('restart');
  $('btn-home-pause').onclick = () => requestPauseDanger('home');
  $('btn-pause-cancel').onclick = resetPauseConfirm;
  $('btn-pause-confirm').onclick = () => {
    const act = pendingPauseDanger;
    resetPauseConfirm();
    if (act === 'restart') startRun();
    else if (act === 'home') goHome();
  };

  function doReroll() {
    if (!game || !game.choices.length || performance.now() < choiceUnlockAt) return;
    sound.unlock();
    if (game.reroll()) {
      const tiers = game.choices.map((c) => game!.tierOf(c));
      if (tiers.includes('prism')) {
        setTimeout(() => sound.play('hex_reveal_prism'), 160);
      } else if (tiers.includes('gold')) {
        setTimeout(() => sound.play('hex_reveal_gold'), 160);
      }
      lastChoicesKey = '';
      updateHud();
    }
  }
  $('btn-reroll').onclick = doReroll;

  $('btn-settle-pause').onclick = () => {
    if (!game) return;
    paused = false;
    resetPauseConfirm();
    pauseOverlay.classList.add('hidden');
    game.finish('提前打烊');
    updateHud();
  };

  function triggerDash() {
    if (!game || paused || game.result || game.choices.length) return;
    let ix = joy.active ? joy.dx : 0;
    let iy = joy.active ? joy.dy : 0;
    if (keys.has('w') || keys.has('arrowup')) iy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iy += 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (game.dash(ix, iy)) {
      dashedInRun = true;
    }
  }

  $('btn-dash').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.pointerType === 'touch') setInputMode('touch');
    sound.unlock();
    triggerDash();
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    setInputMode('keyboard');
    keys.add(k);
    if ((e.code === 'Space' || k === 'shift') && game && !paused && !game.result && !game.choices.length) {
      e.preventDefault();
      triggerDash();
    }
    if (game && game.choices.length && performance.now() >= choiceUnlockAt) {
      if (k === '1' || k === '2' || k === '3') {
        sound.unlock();
        const choice = game.choices[Number(k) - 1];
        if (choice !== undefined) {
          game.choose(choice);
          updateHud();
        }
      } else if (k === 'r' && game.rerolls > 0) {
        doReroll();
      }
    }
    if (k === 'escape') {
      if (!shopOverlay.classList.contains('hidden')) {
        closeShop();
      } else if (!bookOverlay.classList.contains('hidden')) {
        closeBook();
      } else if (paused) {
        if (pendingPauseDanger) resetPauseConfirm();
        else closePause();
      } else if (game && !game.result && !game.choices.length) {
        openPause();
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  // 切后台或窗口失焦时自动暂停，保护战斗中不掉血
  const autoPauseIfPlaying = () => {
    if (game && !paused && !game.result && !game.choices.length) {
      openPause();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) autoPauseIfPlaying();
  });
  window.addEventListener('blur', autoPauseIfPlaying);

  function stagePoint(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * viewH,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (e.pointerType === 'touch') setInputMode('touch');
    if (!game || paused || game.result || game.choices.length) return;
    const pt = stagePoint(e);
    joy.active = true;
    joy.id = e.pointerId;
    joy.ox = joy.x = pt.x;
    joy.oy = joy.y = pt.y;
    joy.dx = 0;
    joy.dy = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    const pt = stagePoint(e);
    const dx = pt.x - joy.ox;
    const dy = pt.y - joy.oy;
    const len = Math.hypot(dx, dy);
    const maxR = 68;
    const clamped = Math.min(len, maxR);
    joy.x = joy.ox + (len > 0.001 ? (dx / len) * clamped : 0);
    joy.y = joy.oy + (len > 0.001 ? (dy / len) * clamped : 0);
    joy.dx = len > 6 ? dx / len : 0;
    joy.dy = len > 6 ? dy / len : 0;
    if (len > 12) movedInRun = true;
  });
  const releaseJoy = (e: PointerEvent) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
  };
  canvas.addEventListener('pointerup', releaseJoy);
  canvas.addEventListener('pointercancel', releaseJoy);

  function renderLoadoutIcons(target: HTMLElement, g: Game) {
    const eqW: { i: number; lv: number }[] = [];
    const eqP: { i: number; lv: number }[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (g.weapons[i] > 0) eqW.push({ i, lv: g.weapons[i] });
      if (g.passives[i] > 0) eqP.push({ i, lv: g.passives[i] });
    }
    let html = '';
    for (const it of eqW) {
      const isEvo = it.lv === 6;
      html += `<div class="equip-cell${isEvo ? ' evo' : ''}" title="${isEvo ? packageNames[it.i] : dishes[it.i]}">${ico(DISH_ICONS[it.i], 'ico-sm')}<span class="equip-lv">${isEvo ? '满' : it.lv}</span></div>`;
    }
    if (eqW.length && eqP.length) html += '<span class="equip-div"></span>';
    for (const it of eqP) {
      html += `<div class="equip-cell spice" title="${spices[it.i]}">${ico(SPICE_ICONS[it.i], 'ico-xs')}<span class="equip-lv">${it.lv}</span></div>`;
    }
    target.innerHTML = html;
  }

  function updateHud() {
    if (!game) return;
    const clockEl = $('hud-clock');
    if (game.boss && game.boss.life > 0) {
      clockEl.classList.add('boss-time');
      clockEl.textContent = `决战 · ${formatDuration(game.overtime)}`;
    } else {
      clockEl.classList.remove('boss-time');
      const remain = Math.max(0, BOSS_SPAWN_TIME - game.time);
      clockEl.textContent = `${formatNightClock(game.time)} · 距博主 ${formatDuration(remain)}`;
    }
    $('hud-stats').innerHTML = `喂饱 ${game.fed} · ${ico(UI_ICONS.coin, 'ico-xs')} ${game.coins}`;
    $('txt-lv').textContent = `Lv.${game.level}`;

    const xpPct = Math.max(0, Math.min(100, (game.xp / game.need) * 100));
    $('bar-xp').style.width = `${xpPct}%`;
    $('txt-xp').textContent = `经验 ${Math.floor(game.xp)} / ${game.need}`;
    $('xp-strip').classList.toggle('near', xpPct >= 80);

    const hpPct = Math.max(0, Math.min(100, (game.hp / game.max) * 100));
    $('bar-hp').style.width = `${hpPct}%`;
    const shieldTxt = game.shield > 0 ? ` +盾${Math.ceil(game.shield)}` : '';
    $('txt-hp').textContent = `耐心 ${Math.ceil(game.hp)}/${game.max}${shieldTxt}`;

    const heatPct = game.fever > 0 ? Math.min(100, (game.fever / 8) * 100) : Math.min(100, (game.heat / game.heatThreshold) * 100);
    $('bar-heat').style.width = `${heatPct}%`;
    $('txt-heat').textContent = game.fever > 0 ? `飘香 ${game.fever.toFixed(1)}s` : `锅气 ${Math.floor(heatPct)}%`;

    const bossWrap = $('boss-wrap');
    const danmakuEl = $('boss-danmaku');
    if (game.boss && game.boss.life > 0) {
      bossWrap.classList.remove('hidden');
      const bp = Math.max(0, (game.boss.hp / Math.max(1, game.boss.maxHp)) * 100);
      $('bar-boss').style.width = `${bp}%`;
      const phaseTag = game.bossPhase === 2 ? '二阶段狂暴' : '一阶段挑刺';
      $('txt-boss').textContent = `500万粉博主 (${phaseTag}) · ${Math.ceil(game.boss.hp)}`;
      if (game.bossPhase === 2) {
        danmakuEl.classList.remove('hidden');
        const idx = Math.floor(game.overtime * 0.45) % BOSS_DANMAKU.length;
        const pct = ((game.overtime * 42) % 130) - 20;
        danmakuEl.innerHTML = `<div class="danmaku-item" style="right:${pct.toFixed(1)}%">${BOSS_DANMAKU[idx]}</div>`;
      } else {
        danmakuEl.classList.add('hidden');
      }
    } else {
      bossWrap.classList.add('hidden');
      danmakuEl.classList.add('hidden');
    }

    // 仅渲染已装备槽位，且变化时才更新 DOM
    const slotKey = `${game.weapons.join(',')}|${game.passives.join(',')}`;
    if (slotKey !== lastSlotKey) {
      lastSlotKey = slotKey;
      renderLoadoutIcons($('hud-slots'), game);
    }

    // 极简羁绊徽章（仅激活 2/3 件套时展示）
    const synEl = $('hud-synergy');
    let synHtml = '';
    for (const tag of ['spicy', 'fresh', 'street'] as SynergyId[]) {
      const lv = game.synergyLevel(tag);
      if (lv > 0) {
        const info = SYNERGY_INFO[tag];
        synHtml += `<span class="syn-pill">${info.name} ${lv}</span>`;
      }
    }
    synEl.innerHTML = synHtml;

    // 颠勺滑步按钮与环形冷却进度环
    const dashBtn = $('btn-dash');
    const dashSub = $('dash-sub');
    const ringFg = $('dash-ring-fg');
    const ringLen = 245.04;
    if (game.dashCd > 0) {
      dashBtn.classList.add('cooling');
      dashBtn.classList.remove('perfect-ready');
      dashSub.textContent = `${game.dashCd.toFixed(1)}s`;
      const ratio = Math.max(0, Math.min(1, game.dashCd / Math.max(0.1, game.dashMaxCd)));
      ringFg.setAttribute('stroke-dashoffset', (ringLen * ratio).toFixed(1));
    } else if (game.canPerfectDash) {
      dashBtn.classList.remove('cooling');
      dashBtn.classList.add('perfect-ready');
      dashSub.textContent = '完美!';
      ringFg.setAttribute('stroke-dashoffset', '0');
    } else {
      dashBtn.classList.remove('cooling');
      dashBtn.classList.remove('perfect-ready');
      dashSub.textContent = inputMode === 'keyboard' ? '空格' : '就绪';
      ringFg.setAttribute('stroke-dashoffset', '0');
    }

    // 底部操作提示在上手后自动淡出，把底部视野还给战场
    if (!hintDismissed && ((movedInRun && dashedInRun) || (movedInRun && game.time > 5) || game.time > 9)) {
      hintDismissed = true;
      $('hud-hint').classList.add('fade-out');
    }

    const comboEl = $('hud-combo');
    comboEl.classList.remove('t2', 't3');
    if (game.combo >= 3) {
      const tier = game.comboTier;
      if (tier === 2) comboEl.classList.add('t2');
      else if (tier === 3) comboEl.classList.add('t3');
      comboEl.textContent = tier === 3 ? `${game.combo} 连喂 · 巅峰！` : `${game.combo} 连喂！`;
      comboEl.classList.remove('hidden');
    } else {
      comboEl.classList.add('hidden');
    }

    const notice = $('hud-notice');
    const secToRush = 45 - (game.time % 45);
    if (game.messageTime > 0 && game.notice) {
      notice.textContent = game.notice;
      notice.classList.remove('hidden');
    } else if (game.banquet) {
      notice.textContent = `团建大圆桌 · 坚持 ${game.banquet.progress.toFixed(1)}/${game.banquet.need}s (剩 ${Math.ceil(game.banquet.timeLeft)}s)`;
      notice.classList.remove('hidden');
    } else if (game.rush > 0) {
      notice.textContent = `爆单客流潮 · 剩 ${Math.ceil(game.rush)}s`;
      notice.classList.remove('hidden');
    } else if (game.time > 10 && game.time < BOSS_SPAWN_TIME - 5 && secToRush <= 3) {
      notice.textContent = `客流高峰 ${Math.ceil(secToRush)} 秒后涌来！`;
      notice.classList.remove('hidden');
    } else {
      notice.classList.add('hidden');
    }

    const rival = $('rival-banner');
    if (game.tauntTime > 0 && game.tauntBanner) {
      $('rival-text').textContent = game.tauntBanner;
      rival.classList.remove('hidden');
    } else {
      rival.classList.add('hidden');
    }

    const choicesKey = `${game.choices.join(',')}|${game.rerolls}|${inputMode}`;
    if (choicesKey !== lastChoicesKey) {
      const wasHidden = levelOverlay.classList.contains('hidden');
      const prevIds = lastChoicesKey ? lastChoicesKey.split('|')[0].split(',').map(Number) : [];
      lastChoicesKey = choicesKey;
      if (game.choices.length) {
        if (wasHidden) choiceUnlockAt = performance.now() + 280;
        $('level-title').textContent = game.chest ? '开启热搜宝箱' : '选择一个强化';
        $('level-badge').textContent = `Lv.${game.level}`;
        renderLoadoutIcons($('level-loadout'), game);

        const rerollBtn = $('btn-reroll') as HTMLButtonElement;
        if (game.rerolls > 0) {
          rerollBtn.classList.remove('hidden');
          rerollBtn.innerHTML =
            inputMode === 'keyboard'
              ? `全部重随 · 剩 ${game.rerolls} 次 <span class="key-cap">R</span>`
              : `全部重随 · 剩 ${game.rerolls} 次`;
        } else {
          rerollBtn.classList.add('hidden');
        }

        const rerollSvg =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M16 16h5v5"/></svg>';
        const list = $('choice-list');
        list.innerHTML = '';
        game.choices.forEach((cid, idx) => {
          const m = CHOICE_META(game!, cid);
          const col = document.createElement('div');
          col.className = 'hex-col';

          const card = document.createElement('button');
          card.type = 'button';
          const singleFlipped = !wasHidden && prevIds.length === 3 && prevIds[idx] !== cid && prevIds.some((id, i) => i !== idx && id === game!.choices[i]);
          card.className = `choice-card tier-${m.tier}${singleFlipped ? ' flipped' : ''}`;
          const keyHint = inputMode === 'keyboard' ? `<span class="key-cap card-key-corner">${idx + 1}</span>` : '';
          const linksBlock = m.linkHtml ? `<div class="choice-links">${m.linkHtml}</div>` : '';
          card.innerHTML = `
            <span class="hex-crown"></span>
            <span class="hex-gem"></span>
            ${keyHint}
            <div class="choice-badge">${m.badge}</div>
            <div class="choice-ico-wrap"><div class="choice-ico">${ico(m.icon, 'ico-lg')}</div></div>
            <div class="choice-name">${m.title}</div>
            <div class="card-rule"></div>
            <div class="choice-desc">${m.desc}</div>
            ${linksBlock}
          `;
          card.onmouseenter = () => sound.play('hex_hover');
          card.onclick = () => {
            if (performance.now() < choiceUnlockAt) return;
            sound.unlock();
            game?.choose(cid);
            updateHud();
          };
          col.appendChild(card);

          if (game!.rerolls > 0) {
            const slotBtn = document.createElement('button');
            slotBtn.type = 'button';
            slotBtn.className = 'slot-reroll-btn';
            slotBtn.setAttribute('aria-label', `重随第 ${idx + 1} 张强化`);
            slotBtn.innerHTML = `${rerollSvg}<span>刷新</span>`;
            slotBtn.onclick = () => {
              if (!game || performance.now() < choiceUnlockAt) return;
              sound.unlock();
              if (game.rerollSlot(idx)) {
                const newTier = game.tierOf(game.choices[idx]);
                if (newTier === 'prism') setTimeout(() => sound.play('hex_reveal_prism'), 140);
                else if (newTier === 'gold') setTimeout(() => sound.play('hex_reveal_gold'), 140);
                lastChoicesKey = `${game.choices.map((c, i) => (i === idx ? cid : c)).join(',')}|${game.rerolls + 1}|${inputMode}`;
                updateHud();
              }
            };
            col.appendChild(slotBtn);
          }

          list.appendChild(col);
        });
        levelOverlay.classList.remove('hidden');
      } else {
        levelOverlay.classList.add('hidden');
      }
    }

    if (game.result && !receiptShown) {
      receiptShown = true;
      const card = $('receipt-card');
      const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
      card.classList.toggle('black-gold', isBlackGold);
      $('rc-heading').textContent = receiptHeading(game.result);
      $('rc-grade').textContent = game.grade;
      $('rc-diff').textContent = `${game.diffCfg.name} (${game.diffCfg.badge})`;
      $('rc-sub').textContent = `营业时刻 ${formatNightClock(game.time)} · 夜市单局结算`;
      $('rc-result').textContent = game.result;
      $('rc-time').textContent = formatDuration(game.time + game.overtime);
      $('rc-fed').textContent = `${game.fed} 人`;
      $('rc-combo').textContent = `${game.maxCombo} 连`;
      $('rc-perfect').textContent = `${game.perfectCount} 次`;
      $('rc-fever').textContent = `${game.bursts} 次`;
      $('rc-ace').textContent = game.ace;
      $('rc-coins').textContent = `${game.coins} 金币`;
      $('rc-title').textContent = game.title;

      // 本局出摊阵容回显（主菜 + 调料）
      const loadoutEl = $('rc-loadout');
      loadoutEl.innerHTML = '';
      for (let i = 0; i < WEAPON_COUNT; i++) {
        const lv = game.weapons[i];
        if (!lv) continue;
        const isEvo = lv === 6;
        const chip = document.createElement('span');
        chip.className = 'r-dish-chip';
        chip.innerHTML = `${ico(DISH_ICONS[i], 'ico-xs')} ${isEvo ? packageNames[i] : `${DISH_SHORT_NAMES[i]} Lv.${lv}`}`;
        loadoutEl.appendChild(chip);
      }
      for (let i = 0; i < WEAPON_COUNT; i++) {
        const lv = game.passives[i];
        if (!lv) continue;
        const chip = document.createElement('span');
        chip.className = 'r-dish-chip';
        chip.innerHTML = `${ico(SPICE_ICONS[i], 'ico-xs')} ${spices[i]} Lv.${lv}`;
        loadoutEl.appendChild(chip);
      }

      // 新点亮图鉴 / 首通喜报徽章
      const newBooks = save.book.filter(Boolean).length - runStartBookCount;
      const firstClear = game.result === '夜市销冠' && !runStartCleared;
      const bonusTags: string[] = [];
      if (firstClear) bonusTags.push(`首通${game.diffCfg.badge}档`);
      if (newBooks > 0) bonusTags.push(`新点亮 ${newBooks} 道图鉴`);
      const bonusEl = $('rc-bonuses');
      if (bonusTags.length) {
        bonusEl.innerHTML = bonusTags.map((t) => `<span class="r-bonus-tag">${t}</span>`).join('');
        bonusEl.classList.remove('hidden');
      } else {
        bonusEl.classList.add('hidden');
      }

      // 若金币够升级，结算页直接给「去改造摊车」直达按钮
      $('btn-upgrade-receipt').classList.toggle('hidden', !hasAffordableUpgrade());

      const allBook = save.book.every(Boolean);
      $('rc-foot').textContent = allBook ? '全图鉴认证金印 · 感谢光临' : '感谢光临 · 欢迎明天继续来吃';
      receiptOverlay.classList.remove('hidden');
    }
  }

  function drawRoundedRect(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawScene(now: number) {
    ctx.clearRect(0, 0, VIEW_W, viewH);
    const cx = VIEW_W / 2;
    const cy = viewH / 2;
    const mapHalfW = 1280;
    const mapHalfH = 810;
    const rawCamX = game ? game.player.x : now * 0.025;
    const rawCamY = game ? game.player.y : Math.sin(now * 0.0005) * 40;
    const maxCamX = Math.max(0, mapHalfW - cx);
    const maxCamY = Math.max(0, mapHalfH - cy);
    const camX = game ? Math.max(-maxCamX, Math.min(maxCamX, rawCamX)) : rawCamX;
    const camY = game ? Math.max(-maxCamY, Math.min(maxCamY, rawCamY)) : rawCamY;

    // 深色古建外框底色
    ctx.fillStyle = '#18121a';
    ctx.fillRect(0, 0, VIEW_W, viewH);

    if (!game) {
      drawLanterns(now);
      return;
    }

    const sx = fx.shake > 0.1 ? (Math.random() - 0.5) * fx.shake * 2 : 0;
    const sy = fx.shake > 0.1 ? (Math.random() - 0.5) * fx.shake * 2 : 0;
    const zoom = 1 + game.camZoomPulse;
    ctx.save();
    ctx.translate(cx + sx, cy + sy);
    if (zoom > 1.001) ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    // 0. 真正的中国文旅古街四合院广场大地图（2560x1620，镜头夹紧绝不露黑边）
    if (plazaMap.complete && plazaMap.naturalWidth > 0) {
      ctx.drawImage(plazaMap, -mapHalfW, -mapHalfH, mapHalfW * 2, mapHalfH * 2);
      // 《黎明前20分钟》光影聚焦法则：背景微压暗 + 以摊车为中心的暖黄摊灯光晕，让前景人物与特效瞬间跳出
      ctx.fillStyle = 'rgba(14, 10, 22, 0.24)';
      ctx.fillRect(-mapHalfW, -mapHalfH, mapHalfW * 2, mapHalfH * 2);
      const lamp = ctx.createRadialGradient(game.player.x, game.player.y, 40, game.player.x, game.player.y, 380);
      lamp.addColorStop(0, 'rgba(255, 198, 108, 0.16)');
      lamp.addColorStop(0.65, 'rgba(255, 160, 72, 0.05)');
      lamp.addColorStop(1, 'rgba(255, 160, 72, 0)');
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, 380, 0, TAU);
      ctx.fill();
    }

    // 0.5 文旅广场地标装饰物（四角灯笼柱、石狮、竹茶桌、牌坊石柱，不影响中心走位）
    const landmarks: [number, number, number, number][] = [
      [-780, -400, 0, 128],
      [780, -400, 1, 118],
      [-780, 400, 2, 124],
      [780, 400, 3, 132],
      [0, -540, 0, 118],
      [0, 540, 0, 118],
    ];
    for (const [lx, ly, idx, sz] of landmarks) {
      const im = propSprites[idx];
      if (!im || !im.complete || !im.naturalWidth) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + sz * 0.36, sz * 0.34, sz * 0.13, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(im, lx - sz / 2, ly - sz / 2, sz, sz);
    }

    // 1. 热辣蒸汽井盖
    for (const v of game.vents) {
      const pulse = 1 + Math.sin(now * 0.01) * 0.08;
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.fillStyle = 'rgba(255, 92, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 78 * pulse, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ff7b3b';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 76, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#423644';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffbb66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(16, -6);
      ctx.moveTo(-16, 6);
      ctx.lineTo(16, 6);
      ctx.stroke();
      ctx.restore();
    }

    // 1.2 突发大单：公司团建露天大圆桌
    if (game.banquet) {
      const bq = game.banquet;
      const pct = Math.min(1, bq.progress / bq.need);
      ctx.save();
      ctx.translate(bq.x, bq.y);
      ctx.fillStyle = 'rgba(255, 200, 66, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, bq.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 90, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, bq.r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (pct > 0) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, bq.r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * pct);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff5d6';
      ctx.font = 'bold 16px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`团建大圆桌 ${Math.ceil(bq.need - bq.progress)}s`, 0, -bq.r - 12);
      ctx.restore();
    }

    // 1.5 地面残留（臭豆腐毒雾 / 糖画金丝减速带）
    for (const hz of game.hazards) {
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.globalAlpha = Math.min(0.85, hz.life * 0.5);
      if (hz.kind === 'tofu') {
        const g = ctx.createRadialGradient(0, 0, 10, 0, 0, hz.r);
        g.addColorStop(0, 'rgba(192, 132, 252, 0.42)');
        g.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 214, 90, 0.25)';
        ctx.strokeStyle = 'rgba(255, 214, 90, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1.8 Boss 二阶段追踪强光聚光灯
    for (const sp of game.spotlights) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, sp.r);
      g.addColorStop(0, 'rgba(255, 250, 210, 0.55)');
      g.addColorStop(0.75, 'rgba(255, 92, 92, 0.32)');
      g.addColorStop(1, 'rgba(255, 64, 64, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, sp.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, sp.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 2. 牛油火锅（抛物线飞锅 + 落点预警 + 多层沸腾红油池）与臭豆腐香气波（kind === 6）与颠勺气浪（kind === 8）
    for (const q of game.shots.items) {
      if (q.kind === 2) {
        const isEvo = game.weapons[2] === 6;
        const flyDur = 0.36;
        if (q.age < flyDur) {
          // 飞行阶段：落点暖红预警圈 + 高抛旋转手绘铜锅
          const u = q.age / flyDur;
          const arcH = Math.sin(u * Math.PI) * 95;
          ctx.save();
          ctx.translate(q.tx, q.ty);
          ctx.strokeStyle = 'rgba(255, 118, 52, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, q.r * (0.35 + 0.65 * u), 0, TAU);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.translate(q.x, q.y - arcH);
          ctx.rotate(u * TAU * 1.2);
          const sc = 0.85 + Math.sin(u * Math.PI) * 0.45;
          ctx.scale(sc, sc);
          if (hotpotSprite.complete && hotpotSprite.naturalWidth > 0) {
            ctx.drawImage(hotpotSprite, -28, -28, 56, 56);
          } else {
            ctx.fillStyle = '#d9480f';
            ctx.beginPath();
            ctx.arc(0, 0, 18, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
          continue;
        }
        // 落地沸腾红油池：多层径向红油渐变 + 旋转热浪环 + 翻滚油泡 + 中心手绘铜锅光晕
        const fade = Math.min(1, q.life / 0.45);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(q.x, q.y);
        const grad = ctx.createRadialGradient(0, 0, q.r * 0.12, 0, 0, q.r);
        grad.addColorStop(0, isEvo ? 'rgba(255, 152, 38, 0.62)' : 'rgba(245, 76, 28, 0.52)');
        grad.addColorStop(0.62, 'rgba(186, 28, 18, 0.42)');
        grad.addColorStop(1, 'rgba(120, 14, 12, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, q.r, 0, TAU);
        ctx.fill();

        // 旋转翻滚热浪边缘
        ctx.save();
        ctx.rotate(q.age * 1.4);
        ctx.strokeStyle = isEvo ? 'rgba(255, 214, 90, 0.82)' : 'rgba(255, 118, 52, 0.68)';
        ctx.lineWidth = isEvo ? 4 : 2.5;
        ctx.setLineDash([18, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, q.r * 0.92, 0, TAU);
        ctx.stroke();
        ctx.restore();

        // 翻滚热油泡与浮椒
        for (let b = 0; b < 6; b++) {
          const phase = (q.age * 1.7 + b * 0.37) % 1;
          const ang = b * 1.05 + q.id;
          const br = q.r * (0.22 + 0.55 * ((b * 0.29) % 1));
          const bx = Math.cos(ang) * br;
          const by = Math.sin(ang) * br;
          ctx.strokeStyle = `rgba(255, 228, 156, ${(1 - phase) * 0.85})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 3 + phase * 9, 0, TAU);
          ctx.stroke();
        }
        if (hotpotSprite.complete && hotpotSprite.naturalWidth > 0) {
          ctx.globalAlpha = fade * 0.78;
          const bob = Math.sin(q.age * 9) * 2;
          ctx.drawImage(hotpotSprite, -22, -22 + bob, 44, 44);
        }
        ctx.restore();
      } else if (q.kind === 6) {
        // 臭豆腐螺蛳粉：双层柔光香气冲击波 + 旋转香气飘带
        const isEvo = game.weapons[6] === 6;
        const progress = Math.min(1, q.age / 0.42);
        const curR = q.r * (0.25 + 0.75 * progress);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.88);
        const g = ctx.createRadialGradient(0, 0, curR * 0.55, 0, 0, curR);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.75, isEvo ? 'rgba(217, 70, 239, 0.32)' : 'rgba(74, 222, 128, 0.28)');
        g.addColorStop(1, isEvo ? 'rgba(255, 214, 90, 0.55)' : 'rgba(134, 239, 172, 0.5)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, curR, 0, TAU);
        ctx.fill();
        ctx.rotate(q.age * 4);
        ctx.strokeStyle = isEvo ? '#ffd65a' : '#86efac';
        ctx.lineWidth = isEvo ? 5 : 3.5;
        ctx.setLineDash([24, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, curR * 0.96, 0, TAU);
        ctx.stroke();
        ctx.restore();
      } else if (q.kind === 8) {
        // 颠勺滑步起跳锅气冲击波
        const progress = Math.min(1, q.age / 0.28);
        const curR = q.r * (0.3 + 0.7 * progress);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, curR, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. 掉落物（经验球、金币、热搜宝箱）
    for (const q of game.loot.items) {
      const bob = Math.sin(now * 0.008 + q.id) * 3;
      ctx.save();
      ctx.translate(q.x, q.y + bob);
      if (q.kind === 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else if (q.kind === 1) {
        ctx.fillStyle = '#ffd45a';
        ctx.strokeStyle = '#9a5b00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else if (q.kind === 2) {
        ctx.fillStyle = '#ff9f1c';
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 3;
        drawRoundedRect(-14, -12, 28, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(-14, -2, 28, 4);
      } else if (q.kind === 3) {
        // 全屏吸金大磁铁
        ctx.strokeStyle = '#ff4d4f';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 11, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-14, 0, 6, 8);
        ctx.fillRect(8, 0, 6, 8);
      } else {
        // 回血冰镇酸梅汤
        if (drinkSprite.complete && drinkSprite.naturalWidth > 0) {
          ctx.drawImage(drinkSprite, -14, -14, 28, 28);
        } else {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4. 食客渲染（含预警线、拍客闪光扇区、Q弹动画、血条）
    for (const e of game.guests.items) {
      // 骑手/Boss 冲锋预警红线
      if ((e.kind === 4 || e.kind === 7) && e.wait > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 68, 68, 0.78)';
        ctx.lineWidth = e.kind === 7 ? 10 : 5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.angle) * 420, e.y + Math.sin(e.angle) * 420);
        ctx.stroke();
        ctx.restore();
      }
      // 打卡拍客举自拍杆扇形闪光减速区
      if (e.kind === 2 && e.wait > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 250, 190, 0.24)';
        ctx.strokeStyle = 'rgba(255, 235, 130, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, 155, e.angle - 0.62, e.angle + 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const bounce = 1 + Math.sin(e.age * 11 + e.id) * 0.08;
      const sq = e.squish > 0 ? Math.sin((e.squish / 0.14) * Math.PI) * 0.24 : 0;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(2 - bounce + sq, bounce - sq * 0.75);

      // 底部阴影
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, e.r * 0.84, e.r * 0.85, e.r * 0.34, 0, 0, TAU);
      ctx.fill();

      const sp = guestSprites[e.kind];
      if (sp && sp.complete && sp.naturalWidth > 0) {
        const size = e.r * 2.55;
        ctx.save();
        if (game.player.x < e.x) ctx.scale(-1, 1);
        if (e.flash > 0) ctx.filter = 'brightness(2.4)';
        else if (e.fire > 0) ctx.filter = 'saturate(2) hue-rotate(-25deg)';
        else if (e.slow > 0) ctx.filter = 'hue-rotate(175deg)';
        ctx.drawImage(sp, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        // 橘猫（无贴图回退/手绘风）
        ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#fb923c';
        ctx.strokeStyle = '#241218';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.88, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-14, -10);
        ctx.lineTo(-7, -26);
        ctx.lineTo(0, -12);
        ctx.moveTo(0, -12);
        ctx.lineTo(7, -26);
        ctx.lineTo(14, -10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#241218';
        ctx.beginPath();
        ctx.arc(-6, -2, 2.5, 0, TAU);
        ctx.arc(6, -2, 2.5, 0, TAU);
        ctx.fill();
      }

      // 喷火状态火焰 / 易伤紫圈 / 打卡闪光
      if (e.kind === 2 && e.wait > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(e.r * 0.72, -e.r * 0.65, 10, 0, TAU);
        ctx.fill();
      }
      if (e.fire > 0) {
        ctx.fillStyle = '#ffd65a';
        ctx.beginPath();
        ctx.arc(0, -e.r - 8, 9, 0, TAU);
        ctx.fill();
      }
      if (e.fragile > 0) {
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 6, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      // 饥饿条（非满血或精英/Boss/VIP时显示）
      const mhp = Math.max(1, e.maxHp || e.hp);
      if (e.hp < mhp || e.kind === 5 || e.kind === 7 || e.kind === 9) {
        const bw = e.r * 1.9;
        const bx = e.x - bw / 2;
        const by = e.y - e.r - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(bx, by, bw, 6);
        ctx.fillStyle = e.kind === 9 ? '#ffd65a' : e.kind === 6 ? '#fb923c' : '#ff6b6b';
        ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, e.hp / mhp)), 6);
      }
      // 精英/Boss/VIP 名称小签 或 食客催单反差气泡
      if (e.kind === 5 || e.kind === 6 || e.kind === 7 || e.kind === 9) {
        ctx.fillStyle = e.kind === 9 ? '#ffd65a' : '#fff5d6';
        ctx.font = 'bold 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        const tag = e.kind === 9 ? `金冠VIP探子 ${Math.ceil(e.life)}s` : names[e.kind];
        ctx.fillText(tag, e.x, e.y - e.r - 19);
      } else if (e.taunt && e.fire <= 0 && (e.x - game.player.x) ** 2 + (e.y - game.player.y) ** 2 < 290 ** 2) {
        ctx.save();
        ctx.font = 'bold 11px "PingFang SC", sans-serif';
        const tw = ctx.measureText(e.taunt).width + 14;
        const bx = e.x - tw / 2;
        const by = e.y - e.r - 36;
        ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
        ctx.strokeStyle = '#2d1814';
        ctx.lineWidth = 2;
        drawRoundedRect(bx, by, tw, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2d1814';
        ctx.textAlign = 'center';
        ctx.fillText(e.taunt, e.x, by + 14);
        ctx.restore();
      }
    }

    // 4.5 吃饱食客欢呼蹦跳消散动画（不再凭空消失）
    for (const fp of game.fedPops) {
      const u = fp.age / fp.dur;
      const sp = guestSprites[fp.kind];
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      ctx.translate(fp.x, fp.y - Math.sin(u * Math.PI) * 34);
      const sc = 1 + u * 0.28;
      ctx.scale(sc, sc);
      if (sp && sp.complete && sp.naturalWidth > 0) {
        const size = fp.r * 2.55;
        ctx.filter = 'brightness(1.45)';
        ctx.drawImage(sp, -size / 2, -size / 2, size, size);
      }
      ctx.restore();
    }

    // 5. 跟随中的流浪橘猫伙伴
    if (game.cat > 0) {
      const ca = now * 0.004;
      const catX = game.player.x + Math.cos(ca) * 66;
      const catY = game.player.y + Math.sin(ca) * 66;
      ctx.save();
      ctx.translate(catX, catY);
      if (catSprite.complete && catSprite.naturalWidth > 0) {
        ctx.drawImage(catSprite, -24, -24, 48, 48);
      } else {
        ctx.fillStyle = '#ffa94d';
        ctx.strokeStyle = '#3b1d0a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('吸金猫', 0, -24);
      ctx.restore();
    }

    // 5.5 远程敌方弹幕（拍客金白闪光弹 & Boss/精英红色差评弹）
    for (const b of game.enemyBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const isFlash = b.kind === 'flash';
      ctx.fillStyle = isFlash ? '#fef08a' : '#ef4444';
      ctx.strokeStyle = isFlash ? '#f59e0b' : '#fff1f2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isFlash ? '#78350f' : '#ffffff';
      ctx.font = 'bold 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isFlash ? '闪' : '差', 0, 4);
      ctx.restore();
    }

    // 5.8 颠勺滑步残影线
    if (game.dashTrail > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 214, 90, ${(game.dashTrail / 0.26).toFixed(2)})`;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(game.dashStart.x, game.dashStart.y);
      ctx.lineTo(game.player.x, game.player.y);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 玩家手绘小吃车
    ctx.save();
    ctx.translate(game.player.x, game.player.y);
    if (game.shield > 0) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, TAU);
      ctx.stroke();
    }
    if (game.fever > 0 || game.hot || game.comboTier === 3) {
      ctx.fillStyle =
        game.fever > 0 ? 'rgba(255, 138, 61, 0.28)' : game.comboTier === 3 ? 'rgba(255, 214, 90, 0.25)' : 'rgba(255, 82, 82, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, 62 + Math.sin(now * 0.015) * 6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 34, 42, 13, 0, 0, TAU);
    ctx.fill();
    const wob = Math.sin(now * 0.012) * 0.035 + game.moveVx * 0.14;
    ctx.rotate(wob);
    if (cartSprite.complete && cartSprite.naturalWidth > 0) {
      if (game.hurt > 0.12) ctx.filter = 'brightness(2.2)';
      ctx.drawImage(cartSprite, -58, -58, 116, 116);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = game.hurt > 0.12 ? '#ffffff' : '#fff3db';
      ctx.strokeStyle = '#241218';
      ctx.lineWidth = 4;
      drawRoundedRect(-30, -24, 60, 48, 12);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 6.2 摊车脚下极简耐心条（仅受损或有护盾时贴身显示，余光即知血线）
    if (game.hp < game.max || game.shield > 0) {
      const bw = 72;
      const bh = 7;
      const bx = game.player.x - bw / 2;
      const by = game.player.y + 44;
      const hpRatio = Math.max(0, Math.min(1, game.hp / game.max));
      ctx.save();
      ctx.fillStyle = 'rgba(12, 8, 16, 0.78)';
      drawRoundedRect(bx - 1, by - 1, bw + 2, bh + 2, 4);
      ctx.fill();
      ctx.fillStyle = hpRatio < 0.3 ? '#ef4444' : hpRatio < 0.6 ? '#f59e0b' : '#4ade80';
      drawRoundedRect(bx, by, bw * hpRatio, bh, 3);
      ctx.fill();
      if (game.shield > 0) {
        const shRatio = Math.min(1, game.shield / 45);
        ctx.fillStyle = '#7dd3fc';
        drawRoundedRect(bx, by - 4, bw * shRatio, 3, 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. 环绕蒸笼（weapon 1，使用真实手绘蒸笼贴图）
    game.orbit((o) => {
      const isEvo = game!.weapons[1] === 6;
      ctx.save();
      ctx.translate(o.x, o.y);
      if (isEvo) {
        ctx.fillStyle = 'rgba(255, 214, 90, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, TAU);
        ctx.fill();
      }
      if (steamerSprite.complete && steamerSprite.naturalWidth > 0) {
        ctx.drawImage(steamerSprite, -24, -24, 48, 48);
      } else {
        ctx.fillStyle = isEvo ? '#ffd45a' : '#e2b87b';
        ctx.strokeStyle = '#4a2c10';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });

    // 8. 飞行投射物、高压茶柱与召唤糖画（手绘贴图 + 火焰/流光拖尾）
    for (const q of game.shots.items) {
      if (q.kind === 2 || q.kind === 6 || q.kind === 8) continue;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.angle);
      if (q.kind === 0) {
        // 炭火烤串签：火焰流光尾焰 + 焦香肉串
        const isEvo = game.weapons[0] === 6;
        const tail = ctx.createLinearGradient(-34, 0, 14, 0);
        tail.addColorStop(0, 'rgba(255, 120, 32, 0)');
        tail.addColorStop(0.6, isEvo ? 'rgba(255, 214, 90, 0.65)' : 'rgba(255, 112, 42, 0.55)');
        tail.addColorStop(1, 'rgba(255, 244, 200, 0.9)');
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(12, -7);
        ctx.lineTo(18, 0);
        ctx.lineTo(12, 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f5d9a8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.fillStyle = isEvo ? '#ffd45a' : '#c93c14';
        ctx.strokeStyle = '#2d140c';
        ctx.lineWidth = 1.5;
        for (let m = -8; m <= 8; m += 8) {
          ctx.beginPath();
          ctx.arc(m, 0, 5.2, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      } else if (q.kind === 3) {
        // 手打牛肉丸：手绘贴图 + 弹性金光拖尾
        const tail = ctx.createLinearGradient(-32, 0, 0, 0);
        tail.addColorStop(0, 'rgba(255, 204, 86, 0)');
        tail.addColorStop(1, 'rgba(255, 204, 86, 0.55)');
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(-32, 0);
        ctx.lineTo(0, -10);
        ctx.lineTo(0, 10);
        ctx.closePath();
        ctx.fill();
        ctx.rotate(q.age * 10);
        if (beefballSprite.complete && beefballSprite.naturalWidth > 0) {
          const s = q.r * 2.4;
          ctx.drawImage(beefballSprite, -s / 2, -s / 2, s, s);
        } else {
          ctx.fillStyle = '#8d5524';
          ctx.beginPath();
          ctx.arc(0, 0, q.r * 0.8, 0, TAU);
          ctx.fill();
        }
      } else if (q.kind === 4) {
        // 铁板烤冷面回旋镖：手绘烤冷面贴图高速旋转 + 风刃光弧
        ctx.rotate(q.age * 13);
        ctx.strokeStyle = 'rgba(255, 214, 110, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, q.r * 1.05, 0, Math.PI * 1.2);
        ctx.stroke();
        if (noodleSprite.complete && noodleSprite.naturalWidth > 0) {
          const s = q.r * 2.1;
          ctx.drawImage(noodleSprite, -s / 2, -s / 2, s, s);
        } else {
          ctx.fillStyle = '#f6c873';
          drawRoundedRect(-q.r * 0.85, -q.r * 0.55, q.r * 1.7, q.r * 1.1, 8);
          ctx.fill();
        }
      } else if (q.kind === 5) {
        // 长嘴壶工夫茶高压茶瀑：三层流光水柱 + 末端水花
        const isEvo = game.weapons[5] === 6;
        const w = isEvo ? 26 : 16;
        const g = ctx.createLinearGradient(0, -w, 0, w);
        g.addColorStop(0, 'rgba(255, 196, 62, 0)');
        g.addColorStop(0.3, isEvo ? 'rgba(255, 196, 62, 0.78)' : 'rgba(245, 158, 11, 0.68)');
        g.addColorStop(0.5, 'rgba(255, 253, 232, 0.96)');
        g.addColorStop(0.7, isEvo ? 'rgba(255, 196, 62, 0.78)' : 'rgba(245, 158, 11, 0.68)');
        g.addColorStop(1, 'rgba(255, 196, 62, 0)');
        ctx.fillStyle = g;
        drawRoundedRect(0, -w, q.r, w * 2, w);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
        ctx.beginPath();
        ctx.arc(q.r, 0, w * 0.55 + Math.sin(q.age * 35) * 3, 0, TAU);
        ctx.fill();
      } else if (q.kind === 7) {
        // 糖画小兽 / 非遗金龙（真实手绘糖画金龙贴图 + 金色流光尾迹）
        const isEvo = game.weapons[7] === 6;
        ctx.strokeStyle = isEvo ? 'rgba(255, 214, 90, 0.75)' : 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = isEvo ? 5 : 3;
        ctx.beginPath();
        ctx.moveTo(-36, Math.sin(q.age * 18) * 7);
        ctx.quadraticCurveTo(-16, 0, 0, 0);
        ctx.stroke();
        if (dragonSprite.complete && dragonSprite.naturalWidth > 0) {
          const ds = isEvo ? 66 : 48;
          ctx.drawImage(dragonSprite, -ds / 2, -ds / 2, ds, ds);
        } else {
          ctx.fillStyle = isEvo ? '#ffd65a' : '#f59e0b';
          ctx.beginPath();
          ctx.arc(0, 0, q.r * 0.72, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 8.5 打击火花、满足爱心与锅气烟雾粒子
    fx.draw(ctx);

    // 9. 弹跳伤害数字与满足飘字
    ctx.textAlign = 'center';
    for (const t of game.texts.items) {
      const ratio = Math.max(0, Math.min(1, t.life / 0.75));
      const pop = ratio > 0.75 ? 1 + (1 - ratio) * 2.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.translate(t.x, t.y);
      const isCritNum = t.kind === -3;
      const isDmgNum = t.kind === -2;
      const sc = isCritNum ? pop * 1.28 : isDmgNum ? pop * 0.92 : 1;
      ctx.scale(sc, sc);
      ctx.font = isCritNum ? '900 22px "PingFang SC", sans-serif' : isDmgNum ? '900 16px "PingFang SC", sans-serif' : '900 18px "PingFang SC", sans-serif';
      ctx.strokeStyle = '#1b0f16';
      ctx.lineWidth = isCritNum ? 5 : 4;
      ctx.strokeText(t.label, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.label, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // 10. 夜市头顶灯笼串、边缘柔暗角聚焦与 Fever/进化光幕
    drawLanterns(now);
    const vig = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.62, cx, cy, Math.max(cx, cy) * 1.15);
    vig.addColorStop(0, 'rgba(10, 6, 16, 0)');
    vig.addColorStop(1, 'rgba(10, 6, 16, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_W, viewH);
    if (game.evoFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 110, ${(game.evoFlash * 0.7).toFixed(2)})`;
      ctx.fillRect(0, 0, VIEW_W, viewH);
    }
    if (game.fever > 0) {
      const pulse = 0.28 + Math.sin(now * 0.012) * 0.08;
      const edge = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.55, cx, cy, Math.max(cx, cy) * 1.1);
      edge.addColorStop(0, 'rgba(255, 136, 40, 0)');
      edge.addColorStop(1, `rgba(255, 118, 36, ${pulse.toFixed(2)})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, VIEW_W, viewH);
    }

    // 11. 浮动虚拟摇杆
    if (joy.active) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.strokeStyle = 'rgba(255, 214, 90, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(joy.ox, joy.oy, 68, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 182, 72, 0.85)';
      ctx.beginPath();
      ctx.arc(joy.x, joy.y, 26, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawLanterns(now: number) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.quadraticCurveTo(VIEW_W / 2, 62, VIEW_W, 26);
    ctx.stroke();
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const lx = VIEW_W * t;
      const ly = 26 + 4 * t * (1 - t) * 36;
      const sway = Math.sin(now * 0.0025 + i * 1.1) * 4;
      const g = ctx.createRadialGradient(lx + sway, ly + 16, 2, lx + sway, ly + 16, 36);
      g.addColorStop(0, 'rgba(255, 140, 66, 0.32)');
      g.addColorStop(1, 'rgba(255, 140, 66, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx + sway, ly + 16, 36, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.strokeStyle = '#ffd65a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(lx + sway, ly + 14, 11, 14, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  let last = performance.now();
  let hudAccum = 0;

  function loop(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const playing = !!(game && !paused && !game.result && !game.choices.length);
    if (playing && game) {
      let ix = joy.active ? joy.dx : 0;
      let iy = joy.active ? joy.dy : 0;
      if (keys.has('w') || keys.has('arrowup')) iy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) iy += 1;
      if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      if (keys.has('d') || keys.has('arrowright')) ix += 1;
      if (ix !== 0 || iy !== 0) movedInRun = true;
      game.tick(dt, ix, iy);
      steamAccum += dt;
      if (steamAccum >= 0.14) {
        steamAccum = 0;
        fx.emitSteam(game.player.x, game.player.y);
        if (game.comboTier === 3) fx.emitFlame(game.player.x, game.player.y + 18);
        for (const e of game.guests.items) {
          if (e.fire > 0) fx.emitFlame(e.x, e.y);
        }
      }
    }
    fx.update(dt);
    bgm.tick(dt, sound.ctx, playing, sound.muted, !!(game && game.fever > 0));

    drawScene(now);
    hudAccum += dt;
    if (game && hudAccum >= 0.06) {
      hudAccum = 0;
      updateHud();
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  resize();
  syncMuteButtons();
  updateHintText();
  refreshMenu();
  requestAnimationFrame(loop);

  // 暴露调试钩子，便于自动化验收
  (window as unknown as { __nightMarket?: { getGame: () => Game | null; start: () => void } }).__nightMarket = {
    getGame: () => game,
    start: startRun,
  };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWebGame);
  } else {
    mountWebGame();
  }
}
