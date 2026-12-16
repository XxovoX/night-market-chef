import {
  BOSS_DANMAKU,
  BOSS_SPAWN_TIME,
  CURRENT_CITY,
  DIFFICULTIES,
  Game,
  HEX_AUGMENTS,
  MAX_MOD_LEVEL,
  MAX_SLOTS,
  MAX_WEAPON_LV,
  MILESTONES,
  ORDER_OFFERS,
  SYNERGY_INFO,
  Save,
  SynergyId,
  TAU,
  WEAPON_COUNT,
  WEAPON_UNLOCK_HINTS,
  buy,
  claimMilestone,
  dishes,
  effects,
  isDifficultyUnlocked,
  isWeaponUnlocked,
  lore,
  modCost,
  mods,
  names,
  packageEffects,
  packageNames,
  refundMods,
  restore,
  spentModCoins,
  spices,
  starterTraits,
} from './assets/scripts/game';
import { DISH_ICONS, FxPool, MOD_ICONS, NightMarketBGM, SPICE_ICONS, SoundEngine, UI_ICONS } from './assets/scripts/polish';
import { platform } from './assets/scripts/platform';

const ico = (src: string, cls = 'ico') => `<img class="${cls}" src="${src}" alt="" />`;

const STORAGE_KEY = 'night_market_chef_save_v1';
const PREFS_KEY = 'night_market_chef_prefs_v1';
const VIEW_W = 750;

const DISH_SHORT_NAMES = ['烤串', '蒸笼', '火锅', '牛肉丸', '烤冷面', '工夫茶', '臭豆腐', '糖画'];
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
const DISH_SHORT_ROLES = [
  '扇形连射',
  '环绕护体',
  '红油灼烧',
  '连续弹射',
  '往返横扫',
  '高压穿透',
  '香气击退',
  '寻敌糖兽',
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
  if (idx === 0) return `投喂量 +${lv * 4}%`;
  if (idx === 1) return `移速 +${lv * 3}%`;
  if (idx === 2) return `拾取范围 +${lv * 12}%`;
  if (idx === 3) return `耐心上限 +${lv * 15}`;
  if (idx === 4) {
    const rr = (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0);
    return rr > 0 ? `经验 +${lv * 8}% · 刷新 +${rr}` : `经验 +${lv * 8}%`;
  }
  return `爆发所需锅气 -${lv * 3}`;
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

function formatDamageNum(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v >= 100000) return `${(v / 10000).toFixed(1)}万`;
  return v.toLocaleString('zh-CN');
}

function drawRoundBar(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (w <= 0) return;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  g.fill();
}

const SPICE_SHORT_DESC = [
  '冷却 -8%\n满级：焦香回锅气',
  '范围 +12%\n满级：减速增伤 15%',
  '投喂量 +12%\n满级：快饱一口喂满',
  '暴击 +8% · 弹速 +10%\n满级：暴击弹丸',
  '穿透 +1 · 移速 +5%\n满级：颠勺冷却 -20%',
  '暴伤 +15% · Boss +15%\n满级：Boss暴伤 +30%',
  '锅气 +20% · 击退 +18%\n满级：撞击追伤 40',
  '拾取 +18% · 升级回耐心\n满级：拾取加速',
];

const CHOICE_META = (game: Game, id: number) => {
  if (id < WEAPON_COUNT) {
    const lv = game.weapons[id];
    const next = lv + 1;
    let desc = '';
    if (lv === 0) {
      desc = DISH_ROLES[id];
    } else if (id === 0) {
      desc = `齐射 ${lv}→${next} 根\n投喂量提升`;
    } else if (id === 1) {
      const curN = Math.min(5, lv + 1);
      const nextN = Math.min(5, next + 1);
      desc = nextN > curN ? `蒸笼 ${curN}→${nextN} 只\n转速与投喂提升` : '5 只蒸笼提速\n投喂量大幅提升';
    } else if (id === 2) {
      desc = next === 3 ? '一次落 2 锅\n范围扩大' : next === 5 ? '一次落 3 锅\n灼烧大增' : '红油范围扩大\n灼烧提升';
    } else if (id === 3) {
      desc = next === 4 ? '双丸齐发\n弹射 +1 次' : '弹射 +1 次\n弹速提升';
    } else if (id === 4) {
      desc = lv < 4 ? `${lv}→${next} 张齐飞\n面皮加大` : '面皮加大加宽\n往返投喂提升';
    } else if (id === 5) {
      desc = next === 3 ? '双茶柱齐喷\n射程提升' : next === 5 ? '三茶柱横扫\n投喂提升' : '茶柱加粗\n投喂提升';
    } else if (id === 6) {
      desc = '香气圈扩大\n击退与投喂提升';
    } else {
      const counts = [2, 2, 3, 3, 4];
      const curN = counts[Math.min(4, lv - 1)];
      const nextN = counts[Math.min(4, next - 1)];
      desc = nextN > curN ? `糖兽 ${curN}→${nextN} 只\n巡猎提速` : '糖兽移速加快\n巡猎续航提升';
    }

    return {
      icon: DISH_ICONS[id],
      badge: lv === 0 ? '新主菜' : `Lv.${lv}→${next}`,
      title: dishes[id],
      desc,
      tier: 'gold' as const,
    };
  }
  if (id < WEAPON_COUNT * 2) {
    const idx = id - WEAPON_COUNT;
    const lv = game.passives[idx];
    return {
      icon: SPICE_ICONS[idx],
      badge: lv === 0 ? '调料' : `Lv.${lv}→${lv + 1}`,
      title: spices[idx],
      desc: SPICE_SHORT_DESC[idx] || effects[idx],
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
      badge: '招牌套餐',
      title: packageNames[idx],
      desc: shortEvo,
      tier: 'prism' as const,
    };
  }
  if (id === WEAPON_COUNT * 3) {
    return { icon: UI_ICONS.drink, badge: '补给', title: '冰镇酸梅汤', desc: '立刻恢复\n35 点耐心', tier: 'silver' as const };
  }
  if (id === WEAPON_COUNT * 3 + 1) {
    return { icon: UI_ICONS.redpacket, badge: '红包', title: '回头客打赏', desc: '立刻获得\n30 金币', tier: 'gold' as const };
  }
  if (id === WEAPON_COUNT * 3 + 2) {
    return { icon: UI_ICONS.fire, badge: '爆发', title: '猛火颠勺', desc: '立刻触发\n锅气爆发', tier: 'prism' as const };
  }
  const hexIdx = HEX_AUGMENTS.findIndex((h) => h.id === id);
  const hex = hexIdx >= 0 ? HEX_AUGMENTS[hexIdx] : undefined;
  // 14 张招牌绝活各自独立图标，同阶零重复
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
    UI_ICONS.coin, // 11 锅气永动机
    MOD_ICONS[3], // 12 铁锅热得快
    MOD_ICONS[4], // 13 双灶并炒
  ];
  const tierBadge = hex?.tier === 'prism' ? '绝活' : hex?.tier === 'gold' ? '拿手' : '巧手';
  const rawDesc = hex?.desc || '';
  const fmtDesc = rawDesc.includes(' · ') ? rawDesc.replace(' · ', '\n') : rawDesc.replace('并回复', '\n并回复');
  return {
    icon: hexIcons[hexIdx] || UI_ICONS.fire,
    badge: tierBadge,
    title: hex?.name || '神秘绝活',
    desc: fmtDesc,
    tier: hex?.tier || ('silver' as const),
  };
};

const STYLES = `
:root{
  --bg:#140f0d;
  --panel:#231915;
  --panel-light:#2e211b;
  --line:rgba(236,184,116,.24);
  --warm:#ff8a3d;
  --gold:#ffd65a;
  --red:#e85442;
  --green:#4ade80;
  --text:#fff7ec;
  --muted:#cbb7a3;
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0e0a08;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
#app{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#2d1c15,#0e0a08 75%)}
#stage{position:relative;height:100%;aspect-ratio:750/1334;max-width:100vw;max-height:100vh;overflow:hidden;background:#1c1411;box-shadow:0 18px 60px rgba(0,0,0,.68)}
@media (max-aspect-ratio:750/1334){#stage{width:100vw;height:100vh;aspect-ratio:auto}}
canvas{display:block;width:100%;height:100%;touch-action:none}
button{font-family:inherit}
button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;background:rgba(16,10,8,.78);backdrop-filter:blur(6px);z-index:20}
.hidden{display:none!important}

/* 全局轻反馈 Toast（不打断任何操作；首页滑出在顶部金币旁，绝不盖住摊车和橘座） */
.toast{position:absolute;left:50%;top:calc(16px + env(safe-area-inset-top, 0px));transform:translateX(-50%) translateY(-10px);z-index:50;pointer-events:none;background:rgba(34,23,18,.96);border:1.5px solid rgba(255,214,90,.68);color:#fff5dc;font-size:12.5px;font-weight:800;padding:7px 14px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.52);opacity:0;transition:opacity .2s,transform .2s;white-space:nowrap}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.toast.menu-toast{top:calc(58px + var(--wx-top, 0px) + env(safe-area-inset-top, 0px));transform:translateX(-50%) translateY(-8px)}
.toast.menu-toast.show{transform:translateX(-50%) translateY(0)}

/* 局内极简贴边 HUD（顶部极细发光经验带 + 单行紧凑主控 + 贴身视觉反馈） */
.hud{position:absolute;inset:0;pointer-events:none;z-index:10;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:calc(10px + env(safe-area-inset-bottom, 0px))}
.xp-dock{width:100%;padding-top:env(safe-area-inset-top, 0px);background:rgba(16,11,9,.9);border-bottom:1px solid rgba(255,214,90,.28);flex-shrink:0}
.xp-strip{position:relative;width:100%;height:9px;background:linear-gradient(180deg,#18110e,#241914);overflow:hidden}
.xp-fill{position:relative;height:100%;background:linear-gradient(90deg,#f59e0b 0%,#ffd65a 60%,#fff2b2 100%);box-shadow:0 0 12px rgba(255,214,90,.75);transition:width .14s linear}
.xp-strip.near .xp-fill{background:linear-gradient(90deg,#ff8a3d 0%,#fde047 55%,#fff9db 100%);box-shadow:0 0 18px rgba(253,224,71,.95)}
.hud-top{display:flex;flex-direction:column;gap:5px;padding:6px 10px 8px;background:linear-gradient(180deg,rgba(18,12,9,.8) 0%,rgba(18,12,9,.36) 72%,rgba(18,12,9,0) 100%)}
.hud-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.hud-left-group{display:flex;align-items:center;gap:5px;min-width:0}
.lv-chip{background:linear-gradient(180deg,#ffd65a,#d97706);color:#261004;font-size:11px;font-weight:900;padding:3px 7px;border-radius:7px;box-shadow:0 2px 8px rgba(245,158,11,.35);flex-shrink:0;line-height:1.2}
.pill{background:rgba(24,16,13,.82);border:1px solid rgba(236,184,116,.3);border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:800;color:#fff5e4;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0}
.pill.clock-pill{font-variant-numeric:tabular-nums;font-size:12.5px;letter-spacing:.03em;padding:3px 9px 3px 6px}
.pill.clock-pill img{width:16px;height:16px;border-radius:50%;object-fit:contain;background:rgba(255,214,90,.15)}
.pill.boss-time{border-color:#ff6b57;background:rgba(82,18,18,.9);color:#ffe0dc}
.hud-actions{display:flex;gap:6px;flex-shrink:0}
.icon-btn{position:relative;pointer-events:auto;width:32px;height:32px;background:rgba(26,18,15,.86);border:1.5px solid rgba(236,184,116,.28);color:var(--text);border-radius:10px;padding:0;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .1s,border-color .15s,background .15s}
.icon-btn::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100%;height:100%;min-width:44px;min-height:44px}
.icon-btn:hover{border-color:rgba(255,214,90,.62);background:rgba(46,31,24,.94)}
.icon-btn:active{transform:scale(.93)}
.icon-btn svg{width:15px;height:15px;fill:currentColor}
.mini-bars{display:grid;grid-template-columns:1.35fr 1fr;gap:6px}
.bar-wrap{position:relative;height:13px;border-radius:999px;background:rgba(16,11,9,.84);border:1px solid rgba(255,235,205,.16);overflow:hidden}
.bar-fill{height:100%;border-radius:999px;transition:width .12s linear}
.bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.95);letter-spacing:.02em}
.boss-bar{height:16px;background:rgba(48,16,12,.92);border-color:#ffaa4c;box-shadow:0 2px 12px rgba(255,158,67,.35)}
.hud-meta-row{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;min-height:0}
.equip-strip{display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:74%}
.equip-cell{position:relative;width:28px;height:28px;border-radius:7px;background:rgba(26,18,14,.84);border:1.5px solid rgba(235,185,108,.6);display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0;pointer-events:auto;cursor:pointer;transition:transform .1s,border-color .15s}
.equip-cell:active{transform:scale(.92)}
.equip-cell.active-tip{border-color:#fff2b2;box-shadow:0 0 10px rgba(255,214,90,.65)}
.equip-cell.spice{width:25px;height:25px;border-radius:50%;border-color:rgba(125,198,174,.68);background:rgba(18,32,28,.86)}
.equip-cell.evo{border-color:#ffd65a;background:linear-gradient(135deg,rgba(232,84,66,.36),rgba(255,214,90,.42));box-shadow:0 0 8px rgba(255,214,90,.55)}
.equip-cell.empty{pointer-events:none;cursor:default;background:rgba(24,16,13,.45);border:1.5px dashed rgba(236,184,116,.24)}
.equip-cell.spice.empty{background:rgba(18,28,25,.42);border-color:rgba(125,198,174,.24)}
.equip-cell img{width:20px;height:20px;object-fit:contain}
.equip-cell.spice img{width:16px;height:16px}
.equip-lv{position:absolute;right:-3px;bottom:-3px;min-width:13px;height:13px;padding:0 2.5px;border-radius:999px;background:#201612;border:1px solid #ffd65a;color:#ffe58f;font-size:8.5px;font-weight:900;line-height:11px;text-align:center}
.equip-cell.spice .equip-lv{border-color:#8fd6be;color:#d6f5ea}
.equip-cell.evo .equip-lv{background:#ffd65a;color:#261202;border-color:#fff7d6}
.equip-div{width:1px;height:18px;background:rgba(255,235,205,.22);margin:0 2px;flex-shrink:0}
.equip-tip{position:absolute;left:0;top:34px;z-index:16;pointer-events:auto;background:rgba(30,20,16,.95);border:1.5px solid rgba(255,214,90,.58);border-radius:10px;padding:6px 10px;font-size:11.5px;font-weight:800;color:#fff4dc;box-shadow:0 8px 20px rgba(0,0,0,.55);max-width:260px;line-height:1.4}
.equip-tip span{display:block;font-size:10.5px;font-weight:700;color:#dfcaa8;margin-top:2px}
.hud-right-stack{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0}
.synergy-bar{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.syn-pill{font-size:10px;font-weight:900;padding:2px 7px;border-radius:999px;background:rgba(217,70,47,.32);border:1px solid rgba(255,214,90,.65);color:#ffe49e}
.combo-badge{background:linear-gradient(90deg,rgba(255,196,54,.94),rgba(255,106,43,.94));color:#240c04;font-weight:900;font-size:13px;font-style:italic;padding:2px 10px;border-radius:999px;box-shadow:0 3px 12px rgba(255,140,40,.4)}
.combo-badge.t2{background:linear-gradient(135deg,#ff9f43,#e85442);color:#fff}
.combo-badge.t3{background:linear-gradient(135deg,#ffd65a,#ff6b2b);color:#2b1106;box-shadow:0 0 16px rgba(255,214,90,.75)}
.hud-msg-slot{position:relative;height:28px;flex-shrink:0;pointer-events:none}
.order-dock{position:absolute;left:10px;right:10px;top:146px;z-index:14;pointer-events:none;display:flex;justify-content:center}
.order-panel{width:min(100%,430px);background:rgba(29,18,13,.94);border:1px solid rgba(255,214,90,.56);border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.45),0 0 18px rgba(255,138,61,.16);animation:orderIn .22s ease-out both}
.order-head{display:flex;align-items:center;justify-content:space-between;padding:0 4px 5px;color:#ffe49e;font-size:10px;font-weight:900;letter-spacing:.06em}
.order-head span:last-child{color:#ffb86b;font-variant-numeric:tabular-nums}
.order-offers{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.order-card{pointer-events:auto;min-width:0;border:1px solid rgba(255,214,90,.34);border-radius:9px;background:linear-gradient(145deg,rgba(68,35,23,.94),rgba(35,21,16,.96));color:#fff5dc;text-align:left;padding:7px 8px;cursor:pointer;transition:transform .12s,border-color .15s,background .15s}
.order-card:hover{border-color:#ffd65a;background:linear-gradient(145deg,rgba(104,50,27,.96),rgba(45,24,17,.98));transform:translateY(-1px)}
.order-card:active{transform:scale(.97)}
.order-card-name{display:block;font-size:12px;font-weight:900;color:#ffd65a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.order-card-desc{display:block;margin-top:3px;font-size:10px;line-height:1.35;color:#e6cdb0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.order-card-reward{display:block;margin-top:4px;font-size:9.5px;font-weight:900;color:#ffb86b}
.order-active{display:flex;align-items:center;gap:7px;padding:3px 5px}
.order-active-mark{width:7px;height:7px;border-radius:50%;background:#ffd65a;box-shadow:0 0 10px rgba(255,214,90,.8);flex:none}
.order-active-copy{min-width:0;flex:1}
.order-active-name{display:block;font-size:11.5px;font-weight:900;color:#fff0bd}
.order-active-desc{display:block;margin-top:2px;font-size:10px;color:#e6cdb0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.order-active-progress{font-size:11px;font-weight:900;color:#ffd65a;white-space:nowrap;font-variant-numeric:tabular-nums}
@keyframes orderIn{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
.notice{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:96%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0;background:linear-gradient(90deg,rgba(232,96,42,.94),rgba(255,176,46,.94));color:#1e0f05;font-weight:900;font-size:12px;padding:4px 12px;border-radius:999px;box-shadow:0 4px 16px rgba(255,120,40,.35)}
.rival-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:94%;margin:0;background:rgba(28,16,14,.88);border:1px solid rgba(232,84,66,.82);border-radius:999px;padding:4px 12px 4px 6px;display:flex;align-items:center;gap:7px;box-shadow:0 4px 14px rgba(0,0,0,.4);white-space:nowrap}
.rival-banner img{width:24px;height:24px;border-radius:50%;background:#3a1914;border:1px solid #ffd65a;object-fit:contain;flex-shrink:0}
.rival-text{font-size:11.5px;line-height:1.25;color:#fff2e2;font-weight:800;overflow:hidden;text-overflow:ellipsis}
.rival-name{color:#ff9484;margin-right:4px}
.danmaku-bar{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.danmaku-item{position:absolute;top:50%;transform:translateY(-50%);white-space:nowrap;font-size:12.5px;font-weight:900;color:#fff7d6;text-shadow:0 1px 4px rgba(0,0,0,.95)}
.hint-foot{align-self:center;font-size:11.5px;font-weight:700;color:#fff4e2;background:rgba(22,15,12,.72);border:1px solid rgba(236,184,116,.2);border-radius:999px;padding:5px 12px;margin-bottom:4px;transition:opacity .45s ease,transform .45s ease}
.hint-foot.fade-out{opacity:0;transform:translateY(8px)}
@keyframes glideThumb{0%,100%{transform:translate(-18px,0)}50%{transform:translate(18px,0)}}
@keyframes guidePulse{0%,100%{transform:scale(1);opacity:.72}50%{transform:scale(1.12);opacity:.38}}
.touch-guide{position:absolute;left:50%;bottom:calc(124px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;transition:opacity .35s ease,transform .35s ease;z-index:11}
.touch-guide.fade-out{opacity:0;transform:translateX(-50%) translateY(10px)}
.touch-guide.step-dash .touch-guide-ring{display:none}
.touch-guide.step-dash{left:auto;right:14px;bottom:calc(116px + env(safe-area-inset-bottom, 0px));transform:none;align-items:flex-end}
.touch-guide.step-dash.fade-out{opacity:0;transform:translateY(10px)}
.touch-guide-ring{position:relative;width:72px;height:40px;border-radius:999px;border:1.5px dashed rgba(255,214,90,.72);background:rgba(22,15,12,.52);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px rgba(0,0,0,.35)}
.touch-guide-ring::after{content:"";position:absolute;inset:-6px;border-radius:999px;border:1.5px solid rgba(255,214,90,.35);animation:guidePulse 1.5s ease-in-out infinite}
.touch-guide-dot{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff5c2,#ff8a3d);box-shadow:0 0 12px rgba(255,168,72,.85);animation:glideThumb 1.5s ease-in-out infinite}
.touch-guide-label{font-size:12px;font-weight:900;color:#fff6db;background:rgba(24,16,12,.82);border:1px solid rgba(255,214,90,.44);border-radius:999px;padding:4px 12px;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.9)}

/* 颠勺滑步按钮 + 环形冷却环（触屏 76px 拇指大钮，电脑键盘模式自动收小为 54px 不挡视野） */
.dash-btn{pointer-events:auto;position:absolute;right:16px;bottom:calc(28px + env(safe-area-inset-bottom, 0px));width:76px;height:76px;border-radius:50%;border:none;background:radial-gradient(circle at 30% 30%,#ff9b42,#c43131);color:#fff7e6;font-weight:900;font-size:15px;box-shadow:0 6px 20px rgba(255,120,40,.48);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;user-select:none;touch-action:none;transition:transform .1s,filter .15s,width .2s,height .2s}
.dash-btn.kb-compact{width:54px;height:54px;right:14px;bottom:calc(18px + env(safe-area-inset-bottom, 0px));font-size:12px;box-shadow:0 4px 14px rgba(255,120,40,.38);opacity:.9}
.dash-btn.kb-compact .dash-ring{inset:-3px;width:60px;height:60px}
.dash-btn.kb-compact .dash-sub{font-size:9.5px}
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

/* 首页：温暖手绘夜市海报布局（画幅轻抬 9vh 避开底板，让小吃车与橘座完整居中呼吸，主菜永不换行盖画） */
.menu-overlay{padding:0!important;justify-content:space-between!important;overflow-y:auto;overflow-x:hidden;background-color:#110c0a!important;background-image:linear-gradient(180deg,rgba(14,10,8,.74) 0%,rgba(14,10,8,.28) 17%,rgba(14,10,8,0) 34%),linear-gradient(0deg,rgba(14,10,8,.96) 0%,rgba(14,10,8,.84) 22%,rgba(14,10,8,0) 40%),url('./sprites/home_bg.jpg')!important;background-position:center top,center bottom,center -9vh!important;background-size:100% 100%,100% 100%,100% auto!important;background-repeat:no-repeat!important;backdrop-filter:none!important}
.menu-top{width:100%;max-width:460px;padding:calc(12px + var(--wx-top, 0px) + env(safe-area-inset-top, 0px)) calc(16px + var(--wx-right, 0px)) 0 16px;display:flex;flex-direction:column;align-items:center;gap:8px}
.menu-bar{width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px}
.menu-bar-right{display:flex;align-items:center;gap:2px}
@keyframes coinBump{0%{transform:scale(1)}40%{transform:scale(1.12);border-color:#ffd65a}100%{transform:scale(1)}}
.menu-chip{background:rgba(22,15,12,.56);border:1px solid rgba(236,184,116,.28);border-radius:999px;padding:6px 12px 6px 9px;font-size:12px;font-weight:800;color:#fff2d8;display:inline-flex;align-items:center;gap:5px;backdrop-filter:blur(6px);white-space:nowrap}
.menu-chip.bump{animation:coinBump .45s ease}
.menu-link{min-height:44px;background:none;border:none;color:rgba(255,240,220,.88);font-size:12.5px;font-weight:800;padding:0 10px;cursor:pointer;letter-spacing:.02em;text-shadow:0 1px 4px rgba(0,0,0,.85);display:inline-flex;align-items:center;transition:color .15s;border-radius:10px}
.menu-link:hover{color:#ffe6a8}
.menu-link:active{opacity:.72}
.menu-icon{width:44px;height:44px;border-radius:50%;background:rgba(22,15,12,.56);border:1px solid rgba(236,184,116,.26);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;backdrop-filter:blur(6px);transition:border-color .15s,background .15s,transform .1s}
.menu-icon:hover{border-color:rgba(255,214,120,.55)}
.menu-icon:active{transform:scale(.94)}
.menu-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding-top:2px}
.menu-kicker{font-size:11px;font-weight:800;letter-spacing:.16em;color:rgba(255,220,160,.92);text-shadow:0 1px 6px rgba(0,0,0,.9)}
.brand-title{margin:2px 0 0;font-size:40px;font-weight:900;letter-spacing:.12em;color:#fff8ea;text-shadow:0 2px 0 rgba(110,28,16,.92),0 0 24px rgba(255,140,60,.45),0 6px 24px rgba(0,0,0,.55)}
.menu-hook{margin:2px 0 0;font-size:12.5px;font-weight:700;color:rgba(255,244,224,.92);letter-spacing:.04em;text-shadow:0 1px 6px rgba(0,0,0,.92)}
.menu-dish-note{margin:2px 0 0;font-size:10.5px;font-weight:800;color:rgba(255,232,184,.82);background:rgba(22,15,12,.48);border:1px solid rgba(236,184,116,.26);border-radius:999px;padding:2px 10px;letter-spacing:.04em;text-shadow:0 1px 4px rgba(0,0,0,.85)}
.menu-dish-note b{color:#ffe08a;font-weight:900}
.menu-dock{width:100%;max-width:460px;padding:0 14px calc(6px + env(safe-area-inset-bottom, 0px));display:flex;flex-direction:column;gap:4px}
.menu-panel{width:100%;border-radius:20px;padding:10px 12px 4px;background:linear-gradient(180deg,rgba(28,19,15,.82),rgba(16,11,9,.92));border:1px solid rgba(236,184,116,.2);box-shadow:0 14px 36px rgba(0,0,0,.46);backdrop-filter:blur(10px);display:flex;flex-direction:column;gap:6px}
.dock-row{display:flex;align-items:center;gap:8px;min-height:34px}
.dock-label{width:26px;flex-shrink:0;font-size:10.5px;font-weight:800;color:rgba(255,235,205,.52);letter-spacing:.12em}
.diff-bar{display:flex;align-items:center;gap:6px;flex:1}
.diff-tab{position:relative;min-height:44px;background:none;border:none;padding:4px 10px 7px;cursor:pointer;color:rgba(255,244,226,.54);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.2;font-family:inherit;border-radius:8px;transition:color .15s,transform .1s}
.diff-tab .diff-label{display:inline-flex;align-items:center;gap:3px;font-size:13px;font-weight:800;letter-spacing:.04em}
.diff-tab i{font-style:normal;font-size:9.5px;font-weight:700;opacity:.62;white-space:nowrap}
.diff-tab.on{color:#fff6de}
.diff-tab.on i{color:#ffd88a;opacity:.92}
.diff-tab.on::after{content:"";position:absolute;left:10px;right:10px;bottom:2px;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffd65a,#ff8a3d)}
.diff-tab:active{transform:scale(.96)}
/* 首页主菜摘要：只展示当前所选；数量再多也不改变首页高度，点击打开独立选择器 */
.starter-pick{flex:1;min-width:0;min-height:56px;display:flex;align-items:center;gap:9px;padding:6px 10px 6px 7px;border-radius:14px;border:1px solid rgba(236,184,116,.2);background:rgba(255,245,230,.055);cursor:pointer;font-family:inherit;text-align:left;transition:border-color .15s,background .15s,transform .1s}
.starter-pick:hover{border-color:rgba(255,214,120,.44);background:rgba(255,245,230,.095)}
.starter-pick:active{transform:scale(.985)}
.starter-ico-wrap{position:relative;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(255,214,120,.58);background:radial-gradient(circle at 50% 35%,rgba(255,214,90,.25),rgba(255,138,61,.1));box-shadow:0 0 10px rgba(255,190,68,.2);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.starter-ico-wrap img.starter-ico{width:78%;height:78%;object-fit:contain}
.starter-pick-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.starter-pick-name{font-size:13px;font-weight:900;color:#fff3d6;letter-spacing:.02em;line-height:1.28;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.starter-pick-sub{font-size:10.5px;font-weight:700;color:rgba(255,232,196,.62);line-height:1.32}
.starter-pick-go{flex-shrink:0;display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:900;color:#ffd88a;padding-left:4px}
.starter-chev{font-style:normal;font-size:16px;line-height:1;transform:translateY(-1px)}
.starter-new{position:absolute;right:-4px;top:-4px;background:#e85442;color:#fff8e6;font-size:9px;font-weight:900;line-height:1;padding:2px 4px;border-radius:999px;border:1px solid #ffd65a;box-shadow:0 2px 6px rgba(232,84,66,.5)}
.starter-fresh-dot{width:6px;height:6px;border-radius:50%;background:#ff6b52;box-shadow:0 0 6px rgba(255,107,82,.85);margin-left:1px}
/* 主菜选择器（类吸血鬼幸存者独立网格：每格带图标/名称/定位/起手特质，新菜只增行并在弹窗内纵向滚动） */
.starter-picker-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.starter-card{position:relative;display:flex;align-items:center;gap:8px;min-height:66px;padding:8px;border-radius:13px;border:1.5px solid rgba(236,184,116,.18);background:rgba(255,245,230,.045);cursor:pointer;font-family:inherit;text-align:left;transition:border-color .15s,background .15s,transform .1s}
.starter-card:hover{background:rgba(255,245,230,.08);border-color:rgba(236,184,116,.36)}
.starter-card:active{transform:scale(.98)}
.starter-card.on{border-color:#ffd65a;background:linear-gradient(180deg,rgba(255,214,90,.18),rgba(255,138,61,.1));box-shadow:0 0 14px rgba(255,190,68,.18)}
.starter-card-ico{position:relative;width:42px;height:42px;border-radius:50%;border:1.5px solid rgba(255,235,205,.16);background:rgba(255,245,230,.06);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.starter-card.on .starter-card-ico{border-color:#ffd65a;background:radial-gradient(circle at 50% 35%,rgba(255,214,90,.26),rgba(255,138,61,.12))}
.starter-card-ico img{width:78%;height:78%;object-fit:contain;opacity:.88}
.starter-card.on .starter-card-ico img{opacity:1}
.starter-card-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.starter-card-name{font-size:12.5px;font-weight:900;color:#fff3d6;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.starter-card-role{font-size:10px;font-weight:800;color:rgba(255,214,120,.82);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.starter-card-trait{font-size:9.5px;font-weight:700;color:rgba(255,236,208,.56);line-height:1.35;overflow-wrap:anywhere}
.starter-card.on .starter-card-role{color:#ffd88a}
.starter-card.on .starter-card-trait{color:rgba(255,240,214,.75)}
.starter-card-tag{position:absolute;right:7px;top:-7px;padding:1px 6px;border-radius:999px;background:linear-gradient(180deg,#ffd65a,#f59e0b);color:#2a1204;font-size:9px;font-weight:900;line-height:1.35;border:1px solid rgba(28,16,10,.55)}
.menu-goal{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;min-height:14px;font-size:10.5px;font-weight:700;line-height:1.35;color:rgba(255,233,195,.54);text-align:center}
.menu-goal::before{content:"";width:4px;height:4px;border-radius:50%;background:rgba(255,214,120,.58);flex-shrink:0}
.btn{width:100%;min-height:44px;border:none;border-radius:14px;padding:11px 16px;font-size:15.5px;font-weight:900;letter-spacing:.04em;cursor:pointer;transition:transform .1s,filter .15s,border-color .15s,background .15s;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.btn:hover{filter:brightness(1.06)}
.btn:active{transform:scale(.96)}
.btn-primary{background:linear-gradient(180deg,#ffd46e,#ff7b32 62%,#e25624);color:#260c04;box-shadow:0 4px 0 #8d290c,0 10px 22px rgba(255,106,43,.38)}
.btn-start-main{padding:12px 16px;font-size:17px;letter-spacing:.1em;border-radius:14px;background:linear-gradient(180deg,#ffe08a,#ff8a3d 58%,#e85c26);color:#2a1005;box-shadow:0 4px 18px rgba(255,120,40,.34),inset 0 1px 0 rgba(255,255,255,.45)}
.btn-start-main:hover{filter:brightness(1.05)}
.btn-reward{background:linear-gradient(180deg,#ffe48c,#f59e0b 55%,#d9661e);color:#281104;border:1.5px solid #fff0b8;box-shadow:0 4px 18px rgba(245,158,11,.42),inset 0 1px 0 rgba(255,255,255,.55)}
.btn-reward-soft{min-height:40px;padding:8px 12px;font-size:13.5px;background:linear-gradient(90deg,rgba(255,214,90,.2),rgba(255,138,61,.24));color:#ffe69c;border:1.5px solid rgba(255,214,90,.62);box-shadow:0 4px 14px rgba(255,168,64,.18)}
.btn-secondary{background:rgba(42,30,24,.92);color:#fff4e2;border:1.5px solid rgba(236,184,116,.34);backdrop-filter:blur(4px)}
.btn-ghost{background:transparent;color:#d6c0aa;border:1px solid rgba(236,184,116,.22);padding:10px 14px;font-size:13.5px}
.btn-danger{background:rgba(130,30,26,.3);color:#ffb3a8;border:1.5px solid rgba(232,84,66,.45);padding:10px 12px;font-size:13px}
.btn-danger-solid{background:linear-gradient(180deg,#ef4444,#b91c1c);color:#fff;padding:10px 14px;font-size:13.5px}
.btn-row{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.btn-badge{position:relative}
.dot-new{background:#e85442;color:#fff;font-size:10px;font-weight:900;padding:1.5px 6px;border-radius:999px;border:1px solid rgba(255,243,219,.75);box-shadow:0 2px 6px rgba(232,84,66,.35);line-height:1.3;flex-shrink:0}
.dock-links{display:flex;align-items:center;justify-content:center;margin-top:-2px}
.dock-link{flex:1;min-height:44px;background:none;border:none;padding:0 4px;color:rgba(255,244,226,.78);font-size:12px;font-weight:800;letter-spacing:.03em;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:color .15s,transform .1s;border-radius:10px}
.dock-link:hover{color:#ffe6a8}
.dock-link:active{transform:scale(.97)}
.dock-link-sep{width:1px;height:12px;background:rgba(236,184,116,.22);flex-shrink:0}
.dock-link-count{font-size:10.5px;font-weight:800;color:rgba(255,214,120,.74)}
.upgrade-tag{font-size:10px;font-weight:900;color:#ffd65a;letter-spacing:.02em}
.menu-footer{display:flex;flex-direction:column;align-items:center}
.health-advice{font-size:9px;line-height:1.45;color:rgba(235,220,205,.42);text-align:center;padding:0 4px;letter-spacing:.01em}
.menu-age-link{min-height:44px;padding:0 14px;background:none;border:none;color:rgba(255,240,220,.6);font-size:11px;font-weight:800;letter-spacing:.04em;cursor:pointer;text-decoration:underline;text-underline-offset:3px;transition:color .15s}
.menu-age-link:hover{color:#ffe6a8}
@media (max-width:420px){
  .dot-new{font-size:9.5px;padding:1px 5px}
  .hud-row{gap:4px}
  .pill{padding:3px 7px;font-size:11px}
  .brand-title{font-size:36px}
  .menu-panel{padding:10px 10px 4px}
}

/* 通用暖夜胡桃木漆弹窗（固定头尾 + 暗金滚动条，永不把关闭按钮挤出视口） */
.modal-box{width:100%;max-width:416px;background:var(--panel);border:1.5px solid var(--line);border-radius:20px;display:flex;flex-direction:column;max-height:86%;overflow:hidden;box-shadow:0 20px 54px rgba(0,0,0,.68),inset 0 1px 0 rgba(255,235,200,.08)}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:13px 16px 11px;border-bottom:1px solid rgba(236,184,116,.16);flex-shrink:0;background:rgba(28,20,16,.96)}
.modal-head-left{display:flex;align-items:center;gap:8px;min-width:0}
.modal-head-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.modal-title{margin:0;font-size:17.5px;font-weight:900;color:#fff3d6;letter-spacing:.04em;white-space:nowrap}
.modal-close{position:relative;width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(236,184,116,.28);background:rgba(255,245,230,.06);color:#f5e6d2;font-size:19px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,transform .1s,border-color .15s}
.modal-close::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.modal-close:hover{background:rgba(255,214,90,.16);border-color:rgba(255,214,90,.6)}
.modal-close:active{transform:scale(.92)}
.modal-body{position:relative;flex:1;overflow-y:auto;padding:13px 15px;display:flex;flex-direction:column;gap:9px;scrollbar-width:thin;scrollbar-color:rgba(255,214,90,.35) transparent}
.modal-body.has-fade{mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 20px),transparent 100%);-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 20px),transparent 100%);padding-bottom:24px}
.modal-body::-webkit-scrollbar{width:5px}
.modal-body::-webkit-scrollbar-track{background:transparent}
.modal-body::-webkit-scrollbar-thumb{background:rgba(255,214,90,.32);border-radius:999px}
.modal-body::-webkit-scrollbar-thumb:hover{background:rgba(255,214,90,.54)}
.modal-foot{padding:11px 15px 13px;border-top:1px solid rgba(236,184,116,.16);flex-shrink:0;background:rgba(28,20,16,.96);display:flex;flex-direction:column;gap:8px}

/* 中式夜市「白银竹牌 · 鎏金灯笼 · 棱彩翼冠」手绘素材三选一 */
@keyframes plaqueIn{from{opacity:0;transform:translateY(20px) scale(.93)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes sheenSweep{0%{transform:translateX(-170%) skewX(-22deg)}36%,100%{transform:translateX(300%) skewX(-22deg)}}
@keyframes prismAura{0%,100%{filter:drop-shadow(0 10px 18px rgba(0,0,0,.68)) drop-shadow(0 0 12px rgba(96,238,255,.46))}50%{filter:drop-shadow(0 12px 20px rgba(0,0,0,.7)) drop-shadow(0 0 16px rgba(242,116,222,.54))}}
@keyframes cardPick{0%{transform:scale(1)}45%{transform:scale(1.06) translateY(-6px);filter:brightness(1.22)}100%{transform:scale(1.02) translateY(-3px);filter:brightness(1.12)}}
#level-overlay{padding:10px 6px!important;background:radial-gradient(circle at 50% 42%,rgba(44,24,16,.78),rgba(12,8,7,.92))!important;backdrop-filter:blur(5px)!important}
.hex-wrap{width:100%;max-width:444px;display:flex;flex-direction:column;align-items:center;gap:10px}
.hex-banner{width:100%;display:flex;flex-direction:column;align-items:center;gap:7px}
.hex-head-line{width:100%;display:flex;align-items:center;justify-content:center;gap:10px}
.hex-wing{flex:1;max-width:86px;height:1.5px;background:linear-gradient(90deg,transparent,rgba(235,178,90,.88));position:relative}
.hex-wing.right{background:linear-gradient(270deg,transparent,rgba(235,178,90,.88))}
.hex-wing::after{content:"";position:absolute;top:-3px;right:-4px;width:7px;height:7px;border-radius:50%;background:#e85442;border:1.5px solid #ffd65a;box-shadow:0 0 8px rgba(255,180,68,.8)}
.hex-wing.right::after{right:auto;left:-4px}
.hex-title{margin:0;font-size:22px;font-weight:900;letter-spacing:.16em;color:#fff6e0;text-shadow:0 2px 0 rgba(100,26,12,.9),0 2px 18px rgba(255,168,64,.55);white-space:nowrap}
.hex-sub-row{display:flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}
.hex-lv-tag{font-size:11px;font-weight:900;color:#281104;background:linear-gradient(180deg,#ffe08a,#d98a26);border:1px solid #fff0b8;padding:2px 9px;border-radius:999px;letter-spacing:.05em}
.hex-loadout{display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:center}
.choice-list{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:stretch}
.choice-card{position:relative;overflow:visible;width:100%;min-height:292px;padding:84px 18px 28px;border:none;border-radius:0;color:#f2f9ff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;gap:4px;transition:transform .16s ease,filter .18s,opacity .16s;animation:plaqueIn .25s cubic-bezier(.22,1,.36,1) both;background-color:transparent;background-position:center;background-size:100% 100%;background-repeat:no-repeat;filter:drop-shadow(0 10px 16px rgba(0,0,0,.64))}
.choice-card:nth-child(2){animation-delay:.05s}
.choice-card:nth-child(3){animation-delay:.1s}
.choice-card:hover{transform:translateY(-6px);filter:brightness(1.1) drop-shadow(0 14px 20px rgba(0,0,0,.7))}
.choice-card:active{transform:scale(.96)}
.choice-card.picked{animation:cardPick .18s ease forwards!important;z-index:4}
.choice-card.dimmed{opacity:.35;transform:scale(.95);pointer-events:none}
/* 仅限内框深底区域的扫光层（绝不越过顶部透明挂绳/灯笼/翼冠） */
.card-sheen{position:absolute;inset:18.5% 12.5% 7% 12.5%;border-radius:6px;overflow:hidden;pointer-events:none;z-index:1}
.card-sheen::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:46%;background:linear-gradient(90deg,transparent,rgba(206,238,255,.16),transparent);opacity:0}
.choice-card:hover .card-sheen::after{opacity:.75;animation:sheenSweep 1.6s ease-in-out infinite}
/* 白银：冷霜月银竹牌 */
.choice-card.tier-silver{background-image:url('./sprites/ui/card_silver.png')}
/* 黄金：24K 鎏金红灯笼牌 */
.choice-card.tier-gold{background-image:url('./sprites/ui/card_gold.png');filter:drop-shadow(0 10px 18px rgba(0,0,0,.66)) drop-shadow(0 0 11px rgba(255,196,68,.32))}
.choice-card.tier-gold:hover{filter:brightness(1.08) drop-shadow(0 14px 22px rgba(0,0,0,.72)) drop-shadow(0 0 16px rgba(255,204,76,.46))}
.choice-card.tier-gold .card-sheen::after{opacity:1;background:linear-gradient(90deg,transparent,rgba(255,232,148,.22),transparent);animation:sheenSweep 3.8s ease-in-out infinite}
/* 棱彩：幻彩螺钿展翼晶冠牌 */
.choice-card.tier-prism{background-image:url('./sprites/ui/card_prism.png');animation:plaqueIn .25s cubic-bezier(.22,1,.36,1) both,prismAura 2.4s ease-in-out infinite}
.choice-card.tier-prism:hover{filter:brightness(1.1) drop-shadow(0 14px 22px rgba(0,0,0,.72)) drop-shadow(0 0 20px rgba(130,236,255,.6))}
.choice-card.tier-prism .card-sheen::after{opacity:1;background:linear-gradient(90deg,transparent,rgba(104,242,255,.24),rgba(220,136,255,.26),rgba(255,152,226,.22),transparent);animation:sheenSweep 2.3s ease-in-out infinite}
.choice-badge{position:relative;z-index:2;font-size:10px;font-weight:900;padding:1.5px 7px;border-radius:999px;letter-spacing:.05em;background:rgba(164,212,238,.16);color:#d8f1ff;border:1px solid rgba(176,222,246,.46)}
.tier-gold .choice-badge{background:rgba(255,196,64,.2);color:#ffe9a8;border-color:rgba(255,208,88,.62)}
.tier-prism .choice-badge{background:linear-gradient(90deg,rgba(82,232,255,.32),rgba(196,126,255,.36),rgba(255,126,216,.34));color:#fffaff;border-color:rgba(210,242,255,.84);text-shadow:0 1px 4px rgba(38,12,72,.82)}
.choice-ico-wrap{position:relative;z-index:2;width:52px;height:52px;display:flex;align-items:center;justify-content:center;margin:2px 0 1px;flex-shrink:0}
.choice-ico-wrap::before{content:"";position:absolute;inset:-4px;border-radius:50%;filter:blur(9px);opacity:.38;pointer-events:none;background:#7ec4e4}
.tier-gold .choice-ico-wrap::before{background:#ffb836;opacity:.56}
.tier-prism .choice-ico-wrap::before{background:conic-gradient(#5cf2ff,#c684ff,#ff7ad9,#ffe680,#5cf2ff);opacity:.84}
.choice-ico{position:relative;width:48px;height:48px;border-radius:50%;border:2px solid #9ccde4;background:radial-gradient(circle at 50% 35%,rgba(162,216,244,.22),rgba(12,20,28,.95));display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:inset 0 0 0 2.5px rgba(12,20,28,.9)}
.tier-gold .choice-ico{border-color:#f5bf4e;background:radial-gradient(circle at 50% 35%,rgba(255,194,72,.28),rgba(26,14,8,.95))}
.tier-prism .choice-ico{border-color:#d4f4ff;background:radial-gradient(circle at 50% 35%,rgba(182,134,255,.34),rgba(24,14,44,.95))}
.choice-name{position:relative;z-index:2;font-size:12.5px;font-weight:900;line-height:1.22;color:#f4faff;letter-spacing:.01em}
.tier-gold .choice-name{color:#ffefc2}
.tier-prism .choice-name{color:#ffffff;text-shadow:0 0 10px rgba(178,142,255,.72)}
.card-rule{position:relative;z-index:2;width:70%;height:1px;margin:1px 0;background:linear-gradient(90deg,transparent,rgba(168,214,238,.66),transparent)}
.card-rule::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%) rotate(45deg);background:#d8f1ff;box-shadow:0 0 6px rgba(154,218,248,.82)}
.tier-gold .card-rule{background:linear-gradient(90deg,transparent,rgba(255,204,84,.84),transparent)}
.tier-gold .card-rule::after{background:#ffe694;box-shadow:0 0 6px rgba(255,214,104,.88)}
.tier-prism .card-rule{background:linear-gradient(90deg,transparent,#66f0ff,#d48cff,#ff82dc,transparent)}
.tier-prism .card-rule::after{background:#fff8ff;box-shadow:0 0 8px #8cf2ff}
.choice-desc{position:relative;z-index:2;font-size:10.5px;color:#cae0ee;line-height:1.36;font-weight:700;white-space:pre-line;flex:1;display:flex;align-items:center;justify-content:center}
.tier-gold .choice-desc{color:#f7e5c0}
.tier-prism .choice-desc{color:#f0e6ff}
.key-cap{font-size:10px;font-weight:900;min-width:17px;height:17px;padding:0 4px;border-radius:4px;background:rgba(20,13,10,.86);border:1px solid rgba(235,180,90,.5);color:#ffe08a;display:inline-flex;align-items:center;justify-content:center}
.card-key-corner{position:absolute;right:14%;top:20%;z-index:3}
@media (min-width:420px){.choice-list{gap:6px}.choice-card{min-height:312px;padding:90px 21px 30px;gap:5px}.choice-ico-wrap{width:56px;height:56px}.choice-ico{width:52px;height:52px}.choice-name{font-size:13.5px}.choice-desc{font-size:11.5px;line-height:1.4}}
.reroll-bar{display:flex;align-items:center;justify-content:center}
.reroll-btn{position:relative;min-width:48px;height:48px;padding:0 16px;border-radius:999px;border:1.5px solid #dda242;background:radial-gradient(circle at 35% 30%,#382319,#1c120d);color:#ffe296;font-size:13px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 0 0 3px rgba(16,10,8,.7),0 6px 18px rgba(0,0,0,.55),inset 0 0 12px rgba(235,178,86,.18);transition:transform .12s,border-color .15s,box-shadow .15s,color .15s}
.reroll-btn.ad-reroll{border-color:#ff9452;background:linear-gradient(180deg,#4c2016,#29110c);color:#ffecba}
.reroll-btn:hover{border-color:#ffe082;color:#fff7dc;box-shadow:0 0 0 3px rgba(16,10,8,.7),0 0 18px rgba(255,214,90,.42)}
.reroll-btn:active{transform:scale(.93)}
.reroll-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
.reroll-count{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:linear-gradient(180deg,#ffe082,#d48b24);color:#221004;font-size:11px;font-weight:900;line-height:20px;text-align:center}
.reroll-btn.ad-reroll .reroll-count{background:linear-gradient(180deg,#ffb86c,#e85442);color:#fff7e6}

/* 改造商店 & 图鉴 & 销冠排行榜 */
@keyframes shopFlash{0%{border-color:#ffd65a;box-shadow:0 0 16px rgba(255,214,90,.45)}100%{border-color:var(--line);box-shadow:none}}
.shop-item,.book-item,.rank-item{background:var(--panel-light);border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.shop-item.just-bought{animation:shopFlash .55s ease}
.shop-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.shop-pips{display:flex;gap:3px;margin-top:1px}
.shop-pip{width:14px;height:4px;border-radius:999px;background:rgba(255,240,220,.14)}
.shop-pip.on{background:linear-gradient(90deg,#ffd65a,#ff8a3d)}
.shop-stat{font-size:11.5px;color:#d6c3b0;line-height:1.3}
.shop-stat strong{color:#ffd65a}
.buy-btn{min-height:44px;border:none;border-radius:12px;padding:0 12px;min-width:98px;font-size:12.5px;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ffd666,#f08c1a);color:#261202;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;transition:transform .1s,filter .15s}
.buy-btn:active{transform:scale(.95)}
.buy-btn.lack{background:rgba(255,245,230,.07);color:#ffe4a6;border:1.5px solid rgba(255,214,90,.32)}
.buy-btn.lack:hover{background:rgba(255,214,90,.16)}
.buy-btn:disabled{background:#3a2c26;color:#a59283;cursor:default}
.buy-btn.maxed{background:rgba(74,222,128,.16);color:#86efac;border:1px solid rgba(74,222,128,.35)}
.shop-refund-btn{min-height:44px;padding:0 14px;border-radius:14px;background:rgba(255,240,220,.06);border:1.5px solid rgba(236,184,116,.3);color:#f3d7a8;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,transform .1s}
.shop-refund-btn:hover{background:rgba(255,214,90,.14);border-color:rgba(255,214,90,.55)}
.shop-refund-btn:active{transform:scale(.96)}
.shop-foot-row{display:flex;gap:8px;width:100%}
.shop-foot-row .btn{flex:1}

.rank-idx{width:28px;height:28px;border-radius:50%;background:rgba(255,240,220,.08);border:1px solid rgba(236,184,116,.28);color:#e6d2bc;font-size:13px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.rank-idx.top1{background:linear-gradient(180deg,#ffe484,#d98a1c);color:#281104;border-color:#fff5c2;box-shadow:0 2px 10px rgba(255,214,90,.4)}
.rank-idx.top2{background:linear-gradient(180deg,#e6f2ed,#8bb8a8);color:#13241e;border-color:#f0faf6}
.rank-idx.top3{background:linear-gradient(180deg,#f0b884,#b5642e);color:#261004;border-color:#ffdcb8}

.book-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px 15px 0;background:rgba(28,20,16,.96);flex-shrink:0}
.book-tab{min-height:38px;border-radius:10px;border:1px solid rgba(236,184,116,.18);background:rgba(255,245,230,.04);color:#cbb7a3;font-size:13px;font-weight:800;cursor:pointer;transition:background .15s,color .15s,border-color .15s}
.book-tab.on{background:linear-gradient(180deg,rgba(255,214,90,.2),rgba(255,138,61,.16));border-color:rgba(255,214,90,.58);color:#fff4d6}
.book-unlock-pill{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:800;color:#ffd88a;background:rgba(255,138,61,.14);border:1px solid rgba(255,180,90,.34);border-radius:8px;padding:3px 8px}

.book-banner{font-size:12px;color:#ffe6a8;background:rgba(255,214,90,.1);border:1px solid rgba(255,214,90,.28);border-radius:10px;padding:7px 10px;text-align:center;font-weight:700}
.city-station-tag{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;background:linear-gradient(180deg,#ffd65a,#f59e0b);color:#2a1204;font-size:10.5px;font-weight:900;letter-spacing:.04em}
.city-hashtag{font-size:10.5px;font-weight:800;color:#ffb4a8;background:rgba(232,84,66,.18);border:1px solid rgba(255,140,120,.42);border-radius:999px;padding:1px 7px;white-space:nowrap}
.diff-clear{font-size:9.5px;font-weight:900;background:rgba(74,222,128,.2);color:#86efac;border:1px solid rgba(74,222,128,.45);border-radius:999px;padding:1px 6px}
.book-city-card{padding:12px;border-radius:14px;background:linear-gradient(180deg,rgba(54,28,20,.88),rgba(30,20,16,.92));border:1.5px solid rgba(255,196,92,.44);display:flex;flex-direction:column;gap:8px}
.book-city-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13.5px;color:#fff3d6}
.book-city-hook{font-size:12.5px;font-weight:900;color:#ffe6a8;line-height:1.45}
.book-city-meta{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;font-weight:800}
.book-city-meta span{padding:2.5px 8px;border-radius:999px;background:rgba(255,214,90,.1);border:1px solid rgba(255,214,90,.28);color:#f5dca0}
.book-city-lore{font-size:12px;color:#dfd0c0;line-height:1.58}
.book-item{flex-direction:column;align-items:stretch;gap:6px}
.book-item.locked{opacity:.78;background:rgba(36,26,22,.74)}
.book-head{display:flex;width:100%;justify-content:space-between;align-items:center;gap:8px}
.book-recipe{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11.5px;color:#ead9c8;background:rgba(18,12,9,.52);border:1px solid rgba(236,184,116,.18);border-radius:8px;padding:4px 8px}
.book-effect{font-size:12px;color:#ffe4a3;font-weight:700;line-height:1.45}
.book-lore{font-size:11.5px;color:#cbb7a3;line-height:1.45}

/* 复活弹窗：极简 3 枚效果签 */
.revive-perks{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:6px 0}
.revive-perk{background:var(--panel-light);border:1px solid var(--line);border-radius:12px;padding:10px 6px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
.revive-perk strong{font-size:13px;font-weight:900;color:#ffe49c}
.revive-perk span{font-size:10.5px;font-weight:700;color:#cbb7a3}

/* 暂停构筑复盘面板 */
.pause-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.pause-stat{background:var(--panel-light);border:1px solid var(--line);border-radius:10px;padding:7px 6px;text-align:center}
.pause-stat-v{font-size:14px;font-weight:900;color:#fff4dc}
.pause-stat-k{font-size:10.5px;color:#cbb7a3;margin-top:2px}
.pause-section-title{font-size:11.5px;font-weight:900;color:#ffd65a;letter-spacing:.05em;margin-top:2px}
.build-list{display:flex;flex-direction:column;gap:6px}
.build-row{background:var(--panel-light);border:1px solid rgba(236,184,116,.18);border-radius:10px;padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.build-left{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;color:#fff4dc;min-width:0}
.build-right{font-size:11px;font-weight:700;color:#cbb7a3;white-space:nowrap;display:inline-flex;align-items:center;gap:4px}
.build-right.ready{color:#86efac}
.build-right.evo{color:#ffd65a}
.pause-spice-row{display:flex;flex-wrap:wrap;gap:6px}
.pause-spice-chip{background:rgba(18,32,28,.8);border:1px solid rgba(125,198,174,.42);border-radius:999px;padding:3px 8px;font-size:11px;font-weight:800;color:#d6f5ea;display:inline-flex;align-items:center;gap:4px}
.pause-sub-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}

/* 热敏小票（中区独立滚动 + 底部操作栏固定贴底永不裁切 + 出纸与盖章仪式感） */
@keyframes receiptPrint{0%{opacity:0;transform:translateY(-26px)}100%{opacity:1;transform:translateY(0)}}
@keyframes stampSlam{0%{opacity:0;transform:scale(1.65) rotate(-8deg)}70%{opacity:1;transform:scale(.94) rotate(-1deg)}100%{opacity:1;transform:scale(1) rotate(-2deg)}}
.receipt-shell{width:100%;max-width:366px;max-height:94%;display:flex;flex-direction:column;align-items:center;overflow:hidden}
.receipt-scroll{width:100%;flex:1;min-height:0;overflow-y:auto;padding:10px 2px 10px;scrollbar-width:thin;scrollbar-color:rgba(255,214,90,.35) transparent}
.receipt-scroll::-webkit-scrollbar{width:5px}
.receipt-scroll::-webkit-scrollbar-thumb{background:rgba(255,214,90,.32);border-radius:999px}
.receipt{width:100%;background:#faf5e8;color:#221c18;border-radius:2px;padding:18px 17px 14px;box-shadow:0 18px 46px rgba(0,0,0,.62);font-family:"SF Mono","Menlo","PingFang SC",monospace;position:relative;animation:receiptPrint .28s cubic-bezier(.22,1,.36,1) both}
.receipt::before,.receipt::after{content:"";position:absolute;left:0;right:0;height:8px;background-size:16px 8px}
.receipt::before{top:-8px;background-image:linear-gradient(135deg,transparent 50%,#faf5e8 50%),linear-gradient(225deg,transparent 50%,#faf5e8 50%)}
.receipt::after{bottom:-8px;background-image:linear-gradient(45deg,transparent 50%,#faf5e8 50%),linear-gradient(315deg,transparent 50%,#faf5e8 50%)}
.receipt h2{margin:0;text-align:center;font-size:19px;letter-spacing:.06em}
.receipt .sub{text-align:center;font-size:11px;color:#6e6258;margin:4px 0 6px}
.receipt .sep{border-top:1.5px dashed #9d8f80;margin:7px 0}
.receipt .r-row{display:flex;justify-content:space-between;font-size:12.5px;margin:4px 0;font-weight:700}
.receipt .r-loadout{display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap;margin:5px 0}
.receipt .r-dish-chip{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:800;padding:2px 6px;border-radius:6px;background:rgba(34,28,24,.08);border:1px solid rgba(34,28,24,.18)}
.receipt.black-gold .r-dish-chip{background:rgba(255,214,90,.12);border-color:rgba(255,214,90,.42);color:#fce8b2}
.receipt .r-bonuses{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:5px}
.receipt .r-bonus-tag{font-size:11px;font-weight:900;padding:2px 8px;border-radius:999px;background:#c9372c;color:#fff8dc}
.receipt.black-gold .r-bonus-tag{background:#ffd65a;color:#24140a}
.receipt .stamp{margin:7px auto;text-align:center;border:2.5px solid #c9372c;color:#c9372c;border-radius:8px;padding:4px 10px;font-weight:900;font-size:14.5px;transform:rotate(-2deg);background:rgba(201,55,44,.06);animation:stampSlam .3s cubic-bezier(.22,1,.36,1) .2s both}
.barcode{height:20px;margin:7px 14px 4px;background:repeating-linear-gradient(90deg,#221c18 0 2px,transparent 2px 5px,#221c18 5px 9px,transparent 9px 11px,#221c18 11px 12px,transparent 12px 15px);opacity:.78}
.receipt.black-gold .barcode{background:repeating-linear-gradient(90deg,#ffd65a 0 2px,transparent 2px 5px,#ffd65a 5px 9px,transparent 9px 11px,#ffd65a 11px 12px,transparent 12px 15px);opacity:.7}
.receipt-actions{width:100%;flex-shrink:0;display:flex;flex-direction:column;gap:7px;padding-top:10px}
.receipt.black-gold{background:linear-gradient(180deg,#221814,#140e0b);color:#f7e2a8;border:2px solid #ffd65a}
.receipt.black-gold::before{background-image:linear-gradient(135deg,transparent 50%,#221814 50%),linear-gradient(225deg,transparent 50%,#221814 50%)}
.receipt.black-gold::after{background-image:linear-gradient(45deg,transparent 50%,#140e0b 50%),linear-gradient(315deg,transparent 50%,#140e0b 50%)}
.receipt.black-gold .sub{color:#d4bc84}
.receipt.black-gold .sep{border-top-color:#8a6d3b}
.receipt.black-gold .stamp{color:#ffd65a;border-color:#ffd65a}
.grade-badge{display:inline-block;padding:2px 9px;border-radius:999px;background:#c9372c;color:#fff8dc;font-weight:900;font-size:12.5px;margin-left:6px;vertical-align:middle}
.receipt.black-gold .grade-badge{background:#ffd65a;color:#24140a}
/* 小票高清长按保存预览层（适配手机长按存相册，统一关闭头尾） */
.receipt-preview-box{width:100%;max-width:360px;max-height:92%;display:flex;flex-direction:column;align-items:center;gap:10px}
.receipt-preview-head{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px}
.receipt-preview-tip{flex:1;background:rgba(32,22,18,.92);border:1.5px solid rgba(255,214,90,.58);color:#fff5d6;font-size:12.5px;font-weight:800;padding:7px 14px;border-radius:999px;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.45)}
.receipt-preview-frame{width:100%;flex:1;min-height:0;overflow-y:auto;display:flex;justify-content:center;padding:4px 0}
.receipt-preview-img{width:100%;max-width:320px;height:auto;border-radius:6px;box-shadow:0 18px 46px rgba(0,0,0,.72);-webkit-touch-callout:default;user-select:auto;display:block}
/* 结算小票内嵌：可折叠菜品输出明细与占比 */
.r-dmg-toggle{width:100%;min-height:40px;margin:5px 0 3px;padding:6px 10px;border-radius:8px;border:1.5px dashed rgba(157,143,128,.85);background:rgba(34,28,24,.06);color:#3a2f27;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;transition:background .15s,border-color .15s}
.r-dmg-toggle:hover{background:rgba(34,28,24,.11)}
.receipt.black-gold .r-dmg-toggle{border-color:rgba(255,214,90,.48);background:rgba(255,214,90,.1);color:#fde8b2}
.r-dmg-arrow{font-size:11px;opacity:.85;transition:transform .2s}
.r-dmg-toggle.open .r-dmg-arrow{transform:rotate(180deg)}
.r-dmg-panel{margin:4px 0 6px;padding:9px 10px;border-radius:8px;background:rgba(34,28,24,.055);border:1px solid rgba(34,28,24,.14);display:flex;flex-direction:column;gap:7px}
.receipt.black-gold .r-dmg-panel{background:rgba(255,214,90,.07);border-color:rgba(255,214,90,.28)}
.r-dmg-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#6e6258;padding-bottom:4px;border-bottom:1px dashed rgba(157,143,128,.55)}
.receipt.black-gold .r-dmg-head{color:#d4bc84;border-bottom-color:rgba(255,214,90,.3)}
.r-dmg-item{display:flex;flex-direction:column;gap:3px}
.r-dmg-top{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11.5px;font-weight:800}
.r-dmg-name{display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.r-dmg-tag{font-size:9.5px;font-weight:900;padding:0 5px;border-radius:4px;background:#c9372c;color:#fff8dc;flex-shrink:0}
.r-dmg-tag.evo{background:#b45309;color:#fff7d6}
.receipt.black-gold .r-dmg-tag{background:#ffd65a;color:#24140a}
.r-dmg-val{font-size:11.5px;font-weight:900;white-space:nowrap;color:#221c18}
.receipt.black-gold .r-dmg-val{color:#fff4d6}
.r-dmg-pct{font-size:11px;font-weight:800;color:#c9372c;margin-left:4px}
.receipt.black-gold .r-dmg-pct{color:#ffd65a}
.r-dmg-track{width:100%;height:6px;border-radius:999px;background:rgba(34,28,24,.12);overflow:hidden}
.receipt.black-gold .r-dmg-track{background:rgba(255,255,255,.12)}
.r-dmg-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#e07a3d,#c9372c);transition:width .25s ease}
.r-dmg-fill.ace{background:linear-gradient(90deg,#f59e0b,#dc2626)}
.receipt.black-gold .r-dmg-fill{background:linear-gradient(90deg,#f59e0b,#ffd65a)}
/* 关底博主喂服慢镜烟花终结演出横幅 */
@keyframes victoryPop{0%{opacity:0;transform:scale(.76) translateY(14px)}55%{opacity:1;transform:scale(1.04) translateY(0)}100%{opacity:1;transform:scale(1) translateY(0)}}
.victory-overlay{position:absolute;inset:0;z-index:19;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:22%;pointer-events:auto;cursor:pointer;background:radial-gradient(circle at 50% 45%,rgba(255,196,72,.16),rgba(14,10,8,.28) 72%)}
.victory-plaque{padding:13px 24px;border-radius:18px;text-align:center;background:linear-gradient(180deg,rgba(56,22,18,.94),rgba(26,11,10,.95));border:2.5px solid #ffd65a;box-shadow:0 0 36px rgba(255,180,58,.65),0 12px 30px rgba(0,0,0,.55);animation:victoryPop .42s cubic-bezier(.22,1,.36,1) both}
.victory-title{font-size:26px;font-weight:900;letter-spacing:.08em;white-space:nowrap;color:#fff7d6;text-shadow:0 0 18px rgba(255,204,72,.85),0 3px 0 #9a2414}
.victory-sub{margin-top:5px;font-size:13px;font-weight:800;color:#ffe29a;letter-spacing:.06em}
.victory-skip{margin-top:10px;font-size:11px;font-weight:700;color:rgba(255,244,214,.78);background:rgba(22,15,12,.68);padding:3px 10px;border-radius:999px}
@media (max-height:700px){.menu-top{gap:6px;padding-top:calc(8px + var(--wx-top, 0px) + env(safe-area-inset-top, 0px))}.menu-hero{gap:2px;padding-top:0}.brand-title{font-size:32px}.menu-dish-note{display:none}.menu-dock{gap:3px;padding-bottom:calc(4px + env(safe-area-inset-bottom, 0px))}.menu-panel{padding:9px 10px 4px;gap:5px}.dock-row{min-height:32px}.starter-pick{min-height:52px}.starter-ico-wrap{width:40px;height:40px}.menu-bar{gap:4px}}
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
            </div>
          </div>
          <div class="hud-top">
            <div class="hud-row">
              <div class="hud-left-group">
                <span class="lv-chip" id="txt-lv">Lv.1</span>
                <div class="pill clock-pill" id="hud-clock"><img src="./sprites/guest_boss.png" alt="" /><span id="hud-clock-txt">05:00</span></div>
              </div>
              <div class="pill" id="hud-stats"><span>喂饱 <span id="hud-fed">0</span></span><span>·</span>${ico(UI_ICONS.coin, 'ico-xs')}<span id="hud-coins">0</span></div>
              <div class="hud-actions">
                <button class="icon-btn" id="btn-mute" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
                <button class="icon-btn" id="btn-pause" type="button" aria-label="暂停游戏" title="暂停游戏"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg></button>
              </div>
            </div>
            <div class="mini-bars">
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-hp" style="width:100%;background:linear-gradient(90deg,#e85442,#ff9b42)"></div>
                <div class="bar-text" id="txt-hp">耐心 100/100</div>
              </div>
              <div class="bar-wrap">
                <div class="bar-fill" id="bar-heat" style="width:0%;background:linear-gradient(90deg,#f59e0b,#e85442)"></div>
                <div class="bar-text" id="txt-heat">锅气 0%</div>
              </div>
            </div>
            <div class="bar-wrap boss-bar hidden" id="boss-wrap">
              <div class="bar-fill" id="bar-boss" style="width:0%;background:linear-gradient(90deg,#f59e0b,#ffd65a)"></div>
              <div class="bar-text" id="txt-boss">500万粉毒舌探店博主</div>
            </div>
            <div class="hud-meta-row">
              <div class="equip-strip" id="hud-slots"></div>
              <div class="equip-tip hidden" id="hud-equip-tip"></div>
              <div class="hud-right-stack">
                <div class="synergy-bar" id="hud-synergy"></div>
                <div class="combo-badge hidden" id="hud-combo">10 连喂！</div>
              </div>
            </div>
            <div class="hud-msg-slot">
              <div class="notice hidden" id="hud-notice"></div>
              <div class="rival-banner hidden" id="rival-banner">
                <img src="./sprites/guest_boss.png" alt="" />
                <div class="rival-text"><span class="rival-name">毒舌博主</span><span id="rival-text"></span></div>
              </div>
              <div class="danmaku-bar hidden" id="boss-danmaku"><div class="danmaku-item" id="danmaku-item"></div></div>
            </div>
          </div>
        </div>
        <div class="touch-guide hidden" id="touch-guide">
          <div class="touch-guide-ring" id="touch-guide-ring"><div class="touch-guide-dot"></div></div>
          <div class="touch-guide-label" id="touch-guide-label">滑动屏幕移动摊车</div>
        </div>
        <button class="dash-btn" id="btn-dash" type="button" aria-label="颠勺滑步">
          <svg class="dash-ring" viewBox="0 0 84 84" aria-hidden="true">
            <circle class="dash-ring-bg" cx="42" cy="42" r="39"></circle>
            <circle class="dash-ring-fg" id="dash-ring-fg" cx="42" cy="42" r="39" stroke-dasharray="245.04" stroke-dashoffset="0"></circle>
          </svg>
          <span>颠勺</span>
          <span class="dash-sub" id="dash-sub">就绪</span>
        </button>
        <div class="hint-foot hidden" id="hud-hint">WASD / 方向键走位 · 空格颠勺滑步 · Esc 暂停</div>
      </div>

      <div id="menu-overlay" class="overlay menu-overlay">
        <div class="menu-top">
          <div class="menu-bar">
            <div class="menu-chip" id="menu-coins">${ico(UI_ICONS.coin, 'ico-sm')} 金币 0</div>
            <div class="menu-bar-right">
              <button class="menu-link" id="btn-rank" type="button" title="销冠排行榜">销冠榜</button>
              <button class="menu-icon" id="btn-mute-menu" type="button" aria-label="静音开关" title="静音开关">${ico(UI_ICONS.soundOn, 'ico')}</button>
            </div>
          </div>
          <div class="menu-hero" id="menu-city">
            <div class="menu-kicker">${CURRENT_CITY.station} · ${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</div>
            <h1 class="brand-title">夜市颠勺王</h1>
            <p class="menu-hook">${CURRENT_CITY.menuHook}</p>
            <p class="menu-dish-note">${CURRENT_CITY.city}限定 · <b>${CURRENT_CITY.dish}</b></p>
          </div>
        </div>
        <div class="menu-dock">
          <div class="menu-panel">
            <div class="dock-row hidden" id="diff-row">
              <span class="dock-label">难度</span>
              <div class="diff-bar" id="diff-bar"></div>
            </div>
            <div class="dock-row">
              <span class="dock-label">主菜</span>
              <button class="starter-pick" id="btn-starter-pick" type="button" aria-haspopup="dialog" aria-controls="starter-overlay">
                <span class="starter-ico-wrap" id="starter-pick-ico"></span>
                <span class="starter-pick-info">
                  <span class="starter-pick-name" id="starter-desc"></span>
                  <span class="starter-pick-sub" id="starter-sub"></span>
                </span>
                <span class="starter-pick-go" id="starter-pick-go">更换<i class="starter-chev" aria-hidden="true">›</i></span>
              </button>
            </div>
            <div class="menu-goal hidden" id="menu-goal"></div>
            <button class="btn btn-start-main" id="btn-start" type="button">${ico(UI_ICONS.fire, 'ico-md')} 开始出摊</button>
            <div class="dock-links">
              <button class="dock-link" id="btn-shop" type="button">${ico(UI_ICONS.cart, 'ico-sm')} 小吃车改造<span class="upgrade-tag hidden" id="shop-dot">可升级</span></button>
              <span class="dock-link-sep"></span>
              <button class="dock-link" id="btn-book" type="button">${ico(UI_ICONS.book, 'ico-sm')} 夜市图鉴 <span class="dock-link-count hidden" id="menu-book-count"></span></button>
            </div>
          </div>
          <div class="menu-footer" id="menu-footer">
            <div class="health-advice">抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。</div>
            <button class="menu-age-link" id="btn-age-tip" type="button">适龄提示 8+</button>
          </div>
        </div>
      </div>

      <div id="starter-overlay" class="overlay hidden" style="z-index:33">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">选择主菜</h2>
            <div class="modal-head-right">
              <span class="pill" id="starter-picker-count">3 道可选</span>
              <button class="modal-close" id="btn-close-starter-x" type="button" aria-label="关闭主菜选择">×</button>
            </div>
          </div>
          <div class="modal-body has-fade">
            <div class="starter-picker-grid" id="starter-picker-grid" role="group" aria-label="已解锁主菜"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-starter" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="level-overlay" class="overlay hidden">
        <div class="hex-wrap">
          <div class="hex-banner">
            <div class="hex-head-line">
              <span class="hex-wing"></span>
              <h2 class="hex-title" id="level-title">添菜上新</h2>
              <span class="hex-wing right"></span>
            </div>
            <div class="hex-sub-row">
              <span class="hex-lv-tag" id="level-badge">Lv.2</span>
              <div class="hex-loadout" id="level-loadout"></div>
            </div>
          </div>
          <div class="choice-list" id="choice-list"></div>
          <div class="reroll-bar">
            <button class="reroll-btn hidden" id="btn-reroll" type="button" aria-label="刷新菜牌"></button>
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
              <div class="pause-stat"><div class="pause-stat-v" id="ps-coins">0 金币</div><div class="pause-stat-k">本局收入</div></div>
            </div>
            <div class="pause-section-title">当前已备主菜</div>
            <div class="build-list" id="ps-weapons"></div>
            <div class="pause-section-title hidden" id="ps-spices-title">已备调料</div>
            <div class="pause-spice-row hidden" id="ps-spices"></div>
            <div class="pause-section-title hidden" id="ps-syn-title">已激活菜系羁绊</div>
            <div class="build-list hidden" id="ps-synergies"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-primary" id="btn-resume" type="button">继续颠勺</button>
            <button class="btn btn-secondary" id="btn-settle-pause" type="button">提前收摊看小票</button>
            <div class="pause-sub-row">
              <button class="btn btn-ghost" id="btn-restart-pause" type="button">重新开摊</button>
              <button class="btn btn-ghost" id="btn-home-pause" type="button">返回首页</button>
            </div>
          </div>
        </div>
          <div class="order-dock hidden" id="order-dock">
            <div class="order-panel">
              <div class="order-head"><span>街坊临时订单</span><span id="order-clock"></span></div>
              <div class="order-offers" id="order-offers"></div>
              <div class="order-active hidden" id="order-active">
                <span class="order-active-mark"></span>
                <div class="order-active-copy">
                  <span class="order-active-name" id="order-active-name"></span>
                  <span class="order-active-desc" id="order-active-desc"></span>
                </div>
                <span class="order-active-progress" id="order-active-progress"></span>
              </div>
            </div>
          </div>
      </div>

      <div id="victory-overlay" class="victory-overlay hidden">
        <div class="victory-plaque">
          <div class="victory-title" id="victory-title">${CURRENT_CITY.victoryTitle}</div>
          <div class="victory-sub" id="victory-sub">${CURRENT_CITY.victorySub}</div>
        </div>
        <div class="victory-skip">轻触屏幕直接看销冠小票</div>
      </div>

      <div id="receipt-overlay" class="overlay hidden">
        <div class="receipt-shell">
          <div class="receipt-scroll">
            <div class="receipt" id="receipt-card">
              <h2><span id="rc-heading">夜市销冠小票</span><span class="grade-badge" id="rc-grade">S</span></h2>
              <div class="sub" id="rc-sub">营业时刻 19:00 · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</div>
              <div class="r-bonuses hidden" id="rc-bonuses"></div>
              <div class="sep"></div>
              <div class="r-row" id="rc-row-diff"><span>夜市档位</span><span id="rc-diff">夜市试营业</span></div>
              <div class="r-row"><span>营业结果</span><span id="rc-result">-</span></div>
              <div class="r-row"><span>营业时长</span><span id="rc-time">00:00</span></div>
              <div class="r-row"><span>喂饱食客</span><span id="rc-fed">0 人</span></div>
              <div class="r-row"><span>最高连喂</span><span id="rc-combo">0 连</span></div>
              <div class="r-row" id="rc-row-perfect"><span>完美颠勺</span><span id="rc-perfect">0 次</span></div>
              <div class="r-row" id="rc-row-fever"><span>锅气爆发</span><span id="rc-fever">0 次</span></div>
              <div class="r-row"><span>王牌菜品</span><span id="rc-ace">-</span></div>
              <div class="r-row"><span>本局收入</span><span id="rc-coins">0 金币</span></div>
              <div class="sep"></div>
              <div class="r-loadout" id="rc-loadout"></div>
              <button class="r-dmg-toggle" id="btn-toggle-damage" type="button" aria-expanded="false">
                <span id="rc-dmg-summary">查看各菜品输出明细</span>
                <span class="r-dmg-arrow">▼</span>
              </button>
              <div class="r-dmg-panel hidden" id="rc-damage-panel"></div>
              <div class="stamp" id="rc-title">夜市新锐摊主</div>
              <div class="barcode"></div>
              <div class="sub" id="rc-foot" style="margin-bottom:0">感谢光临 · 欢迎明天继续来吃</div>
            </div>
          </div>
          <div class="receipt-actions">
            <button class="btn btn-primary" id="btn-again" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再来一摊</button>
            <button class="btn btn-reward-soft hidden" id="btn-double-coins" type="button">${ico(UI_ICONS.coin, 'ico-sm')} 回头客加赏 · 本局金币 ×2</button>
            <button class="btn btn-secondary btn-badge hidden" id="btn-upgrade-receipt" type="button">${ico(UI_ICONS.cart, 'ico-sm')} 去改造小吃车<span class="dot-new">可升级</span></button>
            <div class="btn-row">
              <button class="btn btn-secondary" id="btn-save-receipt" type="button">保存小票</button>
              <button class="btn btn-secondary" id="btn-home-receipt" type="button">返回首页</button>
            </div>
          </div>
        </div>
      </div>

      <div id="revive-overlay" class="overlay hidden" style="z-index:32">
        <div class="modal-box" style="max-width:348px">
          <div class="modal-head">
            <h2 class="modal-title">摊位快忙不过来了！</h2>
            <div class="modal-head-right">
              <span class="pill" id="revive-hint">本局 1 次</span>
              <button class="modal-close" id="btn-close-revive-x" type="button" aria-label="跳过续摊">×</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="revive-perks">
              <div class="revive-perk"><strong>回满耐心</strong><span>原地续摊</span></div>
              <div class="revive-perk"><strong>3 秒无敌</strong><span>护体缓冲</span></div>
              <div class="revive-perk"><strong>震飞全场</strong><span>立刻解围</span></div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-reward" id="btn-revive-go" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再添一把火 · 免费续摊</button>
            <button class="btn btn-ghost" id="btn-revive-skip" type="button">直接收摊结算</button>
          </div>
        </div>
      </div>

      <div id="rank-overlay" class="overlay hidden" style="z-index:32">
        <div class="modal-box">
          <div class="modal-head">
            <h2 class="modal-title">夜市销冠排行榜</h2>
            <button class="modal-close" id="btn-close-rank-x" type="button" aria-label="关闭排行榜">×</button>
          </div>
          <div class="modal-body" id="rank-list"></div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-rank" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="age-overlay" class="overlay hidden" style="z-index:34">
        <div class="modal-box" style="max-width:360px">
          <div class="modal-head">
            <h2 class="modal-title">适龄提示（8+）</h2>
            <button class="modal-close" id="btn-close-age-x" type="button" aria-label="关闭适龄提示">×</button>
          </div>
          <div class="modal-body" style="font-size:13px;line-height:1.65;color:#e5d8ca">
            <p style="margin:0">1. 本游戏是一款以中华夜市美食文化为主题的休闲动作生存小游戏，适用于年满 8 周岁及以上的用户，建议未成年人在家长监护下使用游戏产品。</p>
            <p style="margin:0">2. 本游戏画面采用 Q 版手绘卡通风格，不包含暴力、恐怖、赌博等不良内容，玩法积极健康，有助于了解地方美食文化。</p>
            <p style="margin:0">3. 本游戏无需账号登录，纯单机本地存档，不含任何实名外链或强制消费功能。</p>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-age" type="button">返回</button>
          </div>
        </div>
      </div>

      <div id="receipt-preview-overlay" class="overlay hidden" style="z-index:35">
        <div class="receipt-preview-box">
          <div class="receipt-preview-head">
            <div class="receipt-preview-tip" id="receipt-preview-tip">长按下方小票保存到相册</div>
            <button class="modal-close" id="btn-close-receipt-preview-x" type="button" aria-label="关闭小票预览">×</button>
          </div>
          <div class="receipt-preview-frame">
            <img id="receipt-preview-img" class="receipt-preview-img" alt="夜市结算小票" />
          </div>
          <div class="btn-row" id="receipt-preview-actions">
            <button class="btn btn-primary" id="btn-download-receipt" type="button">下载图片</button>
            <button class="btn btn-secondary" id="btn-close-receipt-preview" type="button">返回</button>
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
          </div>
          <div class="modal-foot">
            <div class="shop-foot-row">
              <button class="shop-refund-btn hidden" id="btn-refund-shop" type="button">无损退回金币</button>
              <button class="btn btn-secondary" id="btn-close-shop" type="button">返回</button>
              <button class="btn btn-primary hidden" id="btn-start-from-shop" type="button">直接出摊</button>
            </div>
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
          <div class="book-tabs" role="tablist">
            <button class="book-tab on" id="tab-book-recipes" type="button" role="tab" aria-selected="true">招牌菜谱</button>
            <button class="book-tab" id="tab-book-city" type="button" role="tab" aria-selected="false">城市风物</button>
          </div>
          <div class="modal-body has-fade">
            <div id="book-recipes-pane" style="display:flex;flex-direction:column;gap:9px">
              <div id="book-list" style="display:flex;flex-direction:column;gap:9px"></div>
            </div>
            <div id="book-city-pane" class="hidden" style="display:flex;flex-direction:column;gap:9px">
              <div class="book-city-card" id="book-city-card">
                <div class="book-city-head">
                  <span class="city-station-tag">${CURRENT_CITY.station}</span>
                  <strong>${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</strong>
                  <span class="city-hashtag">${CURRENT_CITY.hashtag}</span>
                </div>
                <div class="book-city-hook">${CURRENT_CITY.menuHook}</div>
                <div class="book-city-meta">
                  <span>城市限定招牌菜：${CURRENT_CITY.dish}</span>
                  <span>效果：${CURRENT_CITY.dishEffect}</span>
                  <span>守关：${CURRENT_CITY.bossName}</span>
                  <span>风物：${CURRENT_CITY.culture.join(' · ')}</span>
                </div>
                <div class="book-city-lore">${CURRENT_CITY.lore}</div>
              </div>
            </div>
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
  // 动态渲染清晰度（1 = 设备物理像素点对点；卡顿时自动降到 0.65，省掉早期实现里 3~4 倍的超采样像素填充）
  let renderQuality = 1;
  let vigGrad: CanvasGradient | null = null;
  let feverGrad: CanvasGradient | null = null;
  let lanternGlowGrad: CanvasGradient | null = null;
  let plaqueGrad: CanvasGradient | null = null;
  const shotGrad: {
    noodle?: CanvasGradient;
    noodleEvo?: CanvasGradient;
    satay?: CanvasGradient;
    tea?: CanvasGradient;
    teaEvo?: CanvasGradient;
  } = {};
  let lastChoicesKey = '';
  let lastSlotKey = '';
  let lastSynHtml = '';
  let lastOrderKey = '';
  let lastDanmakuIdx = -1;
  let idleSceneAccum = 0;
  let perfEma = 16.7;
  let slowAccum = 0;
  let fastAccum = 0;
  let qualityCooldown = 0;
  let choiceUnlockAt = 0;
  let receiptShown = false;
  let victoryPhase: 'idle' | 'playing' | 'done' = 'idle';
  let victoryTimer = 0;
  let victoryFxAccum = 0;
  let victoryPopIdx = 0;
  let steamAccum = 0;
  let wheelAngle = 0;
  let dustAccum = 0;
  let starterIdx = prefs.starterIdx;
  let difficultyIdx = prefs.difficultyIdx;
  let runStartBookCount = 0;
  let runStartCleared = false;
  let movedInRun = false;
  let dashedInRun = false;
  let hintDismissed = false;
  let toastTimer = 0;

  const isLikelyTouch =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      window.innerWidth <= 820);
  let inputMode: 'touch' | 'keyboard' = isLikelyTouch ? 'touch' : 'keyboard';

  // 离线预烘贴图状态变体（零运行时 ctx.filter 开销，苹果/安卓手机自带网页均满帧且 100% 还原闪白/喷火/减速/吃饱提亮）
  type TintMode = 'flash' | 'fire' | 'slow' | 'fed';
  interface SpritePack {
    base: HTMLImageElement;
    flash?: HTMLCanvasElement;
    fire?: HTMLCanvasElement;
    slow?: HTMLCanvasElement;
    fed?: HTMLCanvasElement;
  }

  function bakeSpriteVariant(img: HTMLImageElement, mode: TintMode): HTMLCanvasElement | undefined {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return undefined;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return undefined;
    g.drawImage(img, 0, 0, w, h);
    try {
      const data = g.getImageData(0, 0, w, h);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 8) continue;
        const r = px[i];
        const gr = px[i + 1];
        const b = px[i + 2];
        if (mode === 'flash') {
          // 锐利暖白受击高亮：保留暗部线条层次同时瞬间闪亮，打击感比滤镜更清晰
          px[i] = Math.min(255, Math.round(r * 0.42 + 195));
          px[i + 1] = Math.min(255, Math.round(gr * 0.42 + 188));
          px[i + 2] = Math.min(255, Math.round(b * 0.42 + 170));
        } else if (mode === 'fire') {
          // 吃辣喷火高饱和红橙色调
          const lum = r * 0.35 + gr * 0.45 + b * 0.2;
          px[i] = Math.min(255, Math.round(r * 0.85 + lum * 0.42 + 78));
          px[i + 1] = Math.min(255, Math.round(gr * 0.56 + 22));
          px[i + 2] = Math.min(255, Math.round(b * 0.24));
        } else if (mode === 'slow') {
          // 醋汁/糖丝冰蓝清透减速色调
          const lum = r * 0.3 + gr * 0.55 + b * 0.15;
          px[i] = Math.min(255, Math.round(r * 0.38 + 30));
          px[i + 1] = Math.min(255, Math.round(gr * 0.72 + lum * 0.26 + 38));
          px[i + 2] = Math.min(255, Math.round(b * 0.75 + lum * 0.42 + 86));
        } else {
          // 吃饱开心暖光提亮
          px[i] = Math.min(255, Math.round(r * 1.32 + 30));
          px[i + 1] = Math.min(255, Math.round(gr * 1.28 + 26));
          px[i + 2] = Math.min(255, Math.round(b * 1.2 + 18));
        }
      }
      g.putImageData(data, 0, 0);
      return c;
    } catch {
      return undefined;
    }
  }

  function loadSpritePack(src: string, modes: TintMode[]): SpritePack {
    const base = new Image();
    const pack: SpritePack = { base };
    const bakeAll = () => {
      for (const m of modes) pack[m] = bakeSpriteVariant(base, m);
    };
    base.onload = bakeAll;
    base.src = src;
    if (base.complete && base.naturalWidth > 0) bakeAll();
    return pack;
  }

  // 预加载手绘美术贴图（离线本地相对路径）
  const loadImg = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  const cartPack = loadSpritePack('./sprites/cart.png', ['flash']);
  const cartSprite = cartPack.base;
  const plazaMap = loadImg('./sprites/plaza_map.jpg');
  const drinkSprite = loadImg('./sprites/icons/ui_drink.png');
  ['./sprites/ui/card_silver.png', './sprites/ui/card_gold.png', './sprites/ui/card_prism.png'].forEach(loadImg);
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
  const catPack = loadSpritePack('./sprites/guest_cat.png', ['flash', 'fire', 'slow', 'fed']);
  const catSprite = catPack.base;
  const guestPacks: (SpritePack | null)[] = [
    loadSpritePack('./sprites/guest_worker.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/guest_student.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/guest_selfie.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/guest_mild.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/guest_rider.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/guest_elite.png', ['flash', 'fire', 'slow', 'fed']),
    catPack,
    loadSpritePack('./sprites/guest_boss.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('./sprites/prop_barrel.png', ['flash']),
  ];
  const guestSprites: (HTMLImageElement | null)[] = guestPacks.map((p) => (p ? p.base : null));

  // 预渲染一次性发光贴图：替代后期战斗里每帧成百上千次 createRadialGradient（光晕、红油池、臭豆腐香气波、聚光灯、经验/金币球）
  function makeRadialTex(size: number, stops: [number, string][]): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [offset, color] of stops) gr.addColorStop(offset, color);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const warmGlowTex = makeRadialTex(128, [
    [0, 'rgba(255,206,120,0.42)'],
    [0.62, 'rgba(255,164,78,0.13)'],
    [1, 'rgba(255,160,72,0)'],
  ]);
  const tofuGlowTex = makeRadialTex(128, [
    [0, 'rgba(192,132,252,0.42)'],
    [1, 'rgba(192,132,252,0)'],
  ]);
  const spotlightTex = makeRadialTex(128, [
    [0, 'rgba(255,250,210,0.55)'],
    [0.75, 'rgba(255,92,92,0.32)'],
    [1, 'rgba(255,64,64,0)'],
  ]);
  const hotpotPoolTex = makeRadialTex(128, [
    [0, 'rgba(245,76,28,0.52)'],
    [0.62, 'rgba(186,28,18,0.42)'],
    [1, 'rgba(120,14,12,0)'],
  ]);
  const hotpotPoolEvoTex = makeRadialTex(128, [
    [0, 'rgba(255,152,38,0.62)'],
    [0.62, 'rgba(186,28,18,0.42)'],
    [1, 'rgba(120,14,12,0)'],
  ]);
  const aromaWaveTex = makeRadialTex(128, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(0,0,0,0)'],
    [0.75, 'rgba(74,222,128,0.28)'],
    [0.93, 'rgba(134,239,172,0.5)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  const aromaWaveEvoTex = makeRadialTex(128, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(0,0,0,0)'],
    [0.75, 'rgba(217,70,239,0.32)'],
    [0.93, 'rgba(255,214,90,0.55)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  function makeOrbTex(coin: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    const g = c.getContext('2d')!;
    const halo = g.createRadialGradient(20, 20, 2, 20, 20, 20);
    halo.addColorStop(0, coin ? 'rgba(255,214,90,0.52)' : 'rgba(125,211,252,0.5)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 40, 40);
    g.beginPath();
    g.arc(20, 20, coin ? 9 : 8, 0, TAU);
    g.fillStyle = coin ? '#ffd45a' : '#38bdf8';
    g.fill();
    g.strokeStyle = coin ? '#9a5b00' : '#e0f2fe';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = coin ? '#fff3b0' : 'rgba(255,255,255,0.85)';
    if (coin) g.fillRect(18.5, 16, 3, 8);
    else {
      g.beginPath();
      g.arc(17.5, 17.5, 2.2, 0, TAU);
      g.fill();
    }
    return c;
  }
  const xpOrbTex = makeOrbTex(false);
  const coinOrbTex = makeOrbTex(true);

  const keys = new Set<string>();
  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };

  const $ = (id: string) => document.getElementById(id)!;
  const setText = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const hud = $('hud');
  const menuOverlay = $('menu-overlay');
  const levelOverlay = $('level-overlay');
  const pauseOverlay = $('pause-overlay');
  const victoryOverlay = $('victory-overlay');
  const receiptOverlay = $('receipt-overlay');
  const receiptPreviewOverlay = $('receipt-preview-overlay');
  const shopOverlay = $('shop-overlay');
  const bookOverlay = $('book-overlay');
  const starterOverlay = $('starter-overlay');
  const reviveOverlay = $('revive-overlay');
  const rankOverlay = $('rank-overlay');
  const ageOverlay = $('age-overlay');
  let lastReceiptDataUrl = '';
  let lastReceiptName = '夜市小票.png';
  let shopFromReceipt = false;
  let bookTab: 'recipes' | 'city' = 'recipes';
  let justBoughtIdx = -1;
  let activeEquipTipKey = '';
  let equipTipTimer = 0;
  let pickCommitTimer = 0;
  const freshUnlockedWeapons = new Set<number>();

  // 微信小游戏初始化 & 顶部胶囊按钮安全区避让
  platform.init();
  const wxInsets = platform.getCapsuleInsets();
  if (wxInsets.top > 0) stage.style.setProperty('--wx-top', `${wxInsets.top}px`);
  if (wxInsets.right > 0) stage.style.setProperty('--wx-right', `${wxInsets.right}px`);

  function showToast(msg: string) {
    const el = $('toast');
    el.textContent = msg;
    // 首页且无弹层时，提示滑出在顶部金币胶囊正下方，绝不遮挡摊车、橘座或底部面板
    const onHome =
      !menuOverlay.classList.contains('hidden') &&
      shopOverlay.classList.contains('hidden') &&
      bookOverlay.classList.contains('hidden') &&
      rankOverlay.classList.contains('hidden') &&
      ageOverlay.classList.contains('hidden');
    el.classList.toggle('menu-toast', onHome);
    el.style.top = '';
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
    if (!sound.muted) {
      sound.unlock();
      sound.play('ui_tap');
    }
    showToast(sound.muted ? '已静音' : '已开启声音');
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
    if (inputMode === 'keyboard') {
      el.textContent = 'WASD / 方向键走位 · 空格颠勺滑步 · Esc 暂停';
      el.classList.remove('hidden', 'fade-out');
    } else {
      el.classList.add('hidden');
    }
    $('btn-dash').classList.toggle('kb-compact', inputMode === 'keyboard');
    const guide = $('touch-guide');
    if (inputMode !== 'touch') guide.classList.add('hidden');
  }

  function hasAffordableUpgrade(): boolean {
    return save.mods.some((lv) => lv < MAX_MOD_LEVEL && save.coins >= modCost(lv));
  }

  function hideEquipTip() {
    activeEquipTipKey = '';
    if (equipTipTimer) {
      window.clearTimeout(equipTipTimer);
      equipTipTimer = 0;
    }
    $('hud-equip-tip').classList.add('hidden');
    $('hud-slots').querySelectorAll('.active-tip').forEach((n) => n.classList.remove('active-tip'));
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const deviceDpr = Math.min(window.devicePixelRatio || 1, 2) * renderQuality;
    viewH = Math.max(900, Math.round((VIEW_W * rect.height) / cssW));
    // 画布后备分辨率对齐设备物理像素（不再固定 750×dpr 造成 3~4 倍超采样填充），并随动态清晰度缩放
    const targetW = Math.max(240, Math.round(cssW * deviceDpr));
    const scale = targetW / VIEW_W;
    canvas.width = targetW;
    canvas.height = Math.max(1, Math.round(viewH * scale));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (game) game.height = viewH;
    // 视图尺寸变化后失效与屏幕/像素坐标绑定的渐变缓存（下次绘制时懒重建）
    vigGrad = null;
    feverGrad = null;
    lanternGlowGrad = null;
    plaqueGrad = null;
    delete shotGrad.noodle;
    delete shotGrad.noodleEvo;
    delete shotGrad.satay;
    delete shotGrad.tea;
    delete shotGrad.teaEvo;
  }

  function openShop(fromReceipt = false) {
    sound.play('ui_tap');
    shopFromReceipt = fromReceipt;
    justBoughtIdx = -1;
    renderShop();
    shopOverlay.classList.remove('hidden');
  }

  function closeShop(silent = false) {
    if (!silent) sound.play('ui_tap');
    shopFromReceipt = false;
    shopOverlay.classList.add('hidden');
  }

  function setBookTab(tab: 'recipes' | 'city') {
    bookTab = tab;
    const isRecipes = tab === 'recipes';
    $('tab-book-recipes').classList.toggle('on', isRecipes);
    $('tab-book-recipes').setAttribute('aria-selected', isRecipes ? 'true' : 'false');
    $('tab-book-city').classList.toggle('on', !isRecipes);
    $('tab-book-city').setAttribute('aria-selected', isRecipes ? 'false' : 'true');
    $('book-recipes-pane').classList.toggle('hidden', !isRecipes);
    $('book-city-pane').classList.toggle('hidden', isRecipes);
  }

  function openBook() {
    sound.play('ui_tap');
    setBookTab('recipes');
    renderBook();
    bookOverlay.classList.remove('hidden');
  }

  function closeBook(silent = false) {
    if (!silent) sound.play('ui_tap');
    bookOverlay.classList.add('hidden');
  }

  function openPause() {
    if (!game || game.result || game.choices.length || game.pendingRevive || victoryPhase === 'playing') return;
    hideEquipTip();
    paused = true;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    renderPauseBuild();
    pauseOverlay.classList.remove('hidden');
  }

  function closePause(silent = false) {
    if (!silent) sound.play('ui_tap');
    paused = false;
    pauseOverlay.classList.add('hidden');
    game?.grantBriefGrace(0.4);
  }

  function renderPauseBuild() {
    if (!game) return;
    $('ps-time').textContent = formatDuration(game.time + game.overtime);
    $('ps-fed').textContent = `${game.fed} 人`;
    $('ps-coins').textContent = `${game.coins} 金币`;
    const settleBtn = $('btn-settle-pause');
    const canReceipt = game.fed > 0 || game.coins > 0 || game.time >= 10;
    settleBtn.classList.toggle('hidden', !canReceipt);
    settleBtn.textContent = game.coins > 0 ? `提前收摊看小票（${game.coins} 金币）` : '提前收摊看小票';

    const wEl = $('ps-weapons');
    wEl.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const lv = game.weapons[i];
      if (!lv) continue;
      const isEvo = lv === 6;
      const row = document.createElement('div');
      row.className = 'build-row';
      row.innerHTML = `
        <div class="build-left">${ico(DISH_ICONS[i], 'ico-md')}<span>${isEvo ? packageNames[i] : dishes[i]}</span></div>
        <div class="build-right${isEvo ? ' evo' : ''}">${isEvo ? '招牌套餐' : `Lv.${lv}/${MAX_WEAPON_LV}`}</div>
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
  }

  function refreshMenu() {
    // 里程碑达成后由系统自动入账，玩家无需再点一次「领奖」
    let autoReward = 0;
    for (let idx = 0; idx < MILESTONES.length; idx++) {
      const m = MILESTONES[idx];
      if (!save.claimed[idx] && m.progress(save) >= m.target && claimMilestone(save, idx)) {
        autoReward += m.reward;
      }
    }
    const coinChip = $('menu-coins');
    if (autoReward > 0) {
      persistSave(save);
      showToast(`里程碑达成 · 自动入账 +${autoReward} 金币`);
      coinChip.classList.remove('bump');
      void coinChip.offsetWidth;
      coinChip.classList.add('bump');
    }

    coinChip.innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} 金币 ${save.coins}`;
    const unlocked = save.book.filter(Boolean).length;
    const bookCountEl = $('menu-book-count');
    bookCountEl.textContent = unlocked > 0 ? `${unlocked}/${WEAPON_COUNT}` : '';
    bookCountEl.classList.toggle('hidden', unlocked <= 0);
    const canUpgrade = hasAffordableUpgrade();
    $('shop-dot').classList.toggle('hidden', !canUpgrade);

    // 平时只保留一行低对比里程碑进度；没有可做的事时整行隐藏
    const goalEl = $('menu-goal');
    const nextIdx = MILESTONES.findIndex((m, idx) => !save.claimed[idx]);
    if (nextIdx >= 0) {
      const m = MILESTONES[nextIdx];
      const cur = Math.min(m.target, Math.max(0, m.progress(save)));
      goalEl.textContent = `下个里程碑：${m.title}（${cur}/${m.target}）`;
      goalEl.classList.remove('hidden');
    } else {
      goalEl.textContent = '';
      goalEl.classList.add('hidden');
    }

    // 仅 1 档难度可用时整行隐藏，默认试营业；解锁新档后才出现文字页签
    if (!isDifficultyUnlocked(save, difficultyIdx)) difficultyIdx = 0;
    const unlockedDiffs = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id));
    $('diff-row').classList.toggle('hidden', unlockedDiffs.length <= 1);
    const diffBar = $('diff-bar');
    diffBar.innerHTML = '';
    for (const d of unlockedDiffs.length > 1 ? unlockedDiffs : []) {
      const info = DIFF_SHORT[d.id] || { label: d.badge, sub: '' };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `diff-tab${difficultyIdx === d.id ? ' on' : ''}`;
      const subTxt = save.clears[d.id] ? `${info.sub} · 已通` : info.sub;
      btn.innerHTML = `<span class="diff-label">${info.label}</span><i>${subTxt}</i>`;
      btn.title = `${d.name}：${d.desc}`;
      btn.onclick = () => {
        difficultyIdx = d.id;
        prefs.difficultyIdx = d.id;
        persistPrefs(prefs);
        sound.play('ui_tap');
        refreshMenu();
      };
      diffBar.appendChild(btn);
    }

    // 首页只展示当前所选主菜摘要；完整已解锁名单放进独立网格选择器，数量增长不挤压首页
    if (!isWeaponUnlocked(save, starterIdx)) starterIdx = 0;
    const unlockedWeapons: number[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) unlockedWeapons.push(i);
    const selectedFresh = freshUnlockedWeapons.has(starterIdx);
    const anyFresh = unlockedWeapons.some((i) => freshUnlockedWeapons.has(i));
    $('starter-pick-ico').innerHTML = `<img class="starter-ico" src="${DISH_ICONS[starterIdx]}" alt="" />${selectedFresh ? '<span class="starter-new">新</span>' : ''}`;
    $('starter-desc').textContent = dishes[starterIdx];
    $('starter-sub').textContent = `${DISH_SHORT_ROLES[starterIdx]} · ${starterTraits[starterIdx]}`;
    $('starter-pick-go').innerHTML = `更换${!selectedFresh && anyFresh ? '<span class="starter-fresh-dot" title="有新解锁主菜"></span>' : ''}<i class="starter-chev" aria-hidden="true">›</i>`;
    $('btn-starter-pick').setAttribute(
      'aria-label',
      `更换主菜：当前 ${dishes[starterIdx]}，${DISH_ROLES[starterIdx]}，${starterTraits[starterIdx]}`
    );
  }

  function renderStarterPicker() {
    if (!isWeaponUnlocked(save, starterIdx)) starterIdx = 0;
    const grid = $('starter-picker-grid');
    const unlockedWeapons: number[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) unlockedWeapons.push(i);
    $('starter-picker-count').textContent = `${unlockedWeapons.length} 道可选`;
    grid.innerHTML = '';
    for (const i of unlockedWeapons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = starterIdx === i;
      btn.className = `starter-card${selected ? ' on' : ''}`;
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.setAttribute('aria-label', `${selected ? '当前主菜 ' : '选择主菜 '}${dishes[i]}：${DISH_ROLES[i]}，${starterTraits[i]}`);
      const fresh = freshUnlockedWeapons.has(i) ? '<span class="starter-new">新</span>' : '';
      btn.innerHTML = `${selected ? '<span class="starter-card-tag">当前</span>' : ''}<span class="starter-card-ico"><img src="${DISH_ICONS[i]}" alt="" />${fresh}</span><span class="starter-card-body"><span class="starter-card-name">${dishes[i]}</span><span class="starter-card-role">${DISH_ROLES[i]}</span><span class="starter-card-trait">${starterTraits[i]}</span></span>`;
      btn.onclick = () => {
        sound.play('ui_tap');
        freshUnlockedWeapons.delete(i);
        starterIdx = i;
        prefs.starterIdx = i;
        persistPrefs(prefs);
        refreshMenu();
        closeStarterPicker(true);
        $('btn-starter-pick').focus({ preventScroll: true });
      };
      grid.appendChild(btn);
    }
  }

  function openStarterPicker() {
    sound.play('ui_tap');
    renderStarterPicker();
    starterOverlay.classList.remove('hidden');
    const current = starterOverlay.querySelector<HTMLButtonElement>('.starter-card.on') ?? starterOverlay.querySelector<HTMLButtonElement>('.starter-card');
    current?.focus({ preventScroll: true });
  }

  function closeStarterPicker(silent = false) {
    if (!silent) sound.play('ui_tap');
    starterOverlay.classList.add('hidden');
  }

  function renderShop() {
    $('shop-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} 金币 ${save.coins}`;
    const list = $('shop-list');
    list.innerHTML = '';
    for (let i = 0; i < mods.length; i++) {
      const lv = save.mods[i] || 0;
      const cost = modCost(lv);
      const maxed = lv >= MAX_MOD_LEVEL;
      const lack = Math.max(0, cost - save.coins);
      const pips = Array.from({ length: MAX_MOD_LEVEL }, (_, p) => `<span class="shop-pip${p < lv ? ' on' : ''}"></span>`).join('');
      const statLine = maxed
        ? `当前 <strong>${modStatText(i, lv)}</strong> · 已满级`
        : lv === 0
          ? `升至 Lv.1：<strong>${modStatText(i, 1)}</strong>`
          : `${modStatText(i, lv)} → <strong>${modStatText(i, lv + 1)}</strong>`;
      const btnLabel = maxed ? '已满级' : `升级 · ${cost} 金币`;
      const btnCls = `buy-btn${maxed ? ' maxed' : lack > 0 ? ' lack' : ''}`;
      const row = document.createElement('div');
      row.className = `shop-item${justBoughtIdx === i ? ' just-bought' : ''}`;
      row.innerHTML = `
        <div class="shop-info">
          <div style="font-weight:900;font-size:14.5px;display:flex;align-items:center;gap:6px">${ico(MOD_ICONS[i] || UI_ICONS.fire, 'ico-md')} ${mods[i]} <span style="color:#ffd65a;font-size:12px">Lv.${lv}/${MAX_MOD_LEVEL}</span></div>
          <div class="shop-pips">${pips}</div>
          <div class="shop-stat">${statLine}</div>
        </div>
        <button class="${btnCls}" type="button"${maxed ? ' disabled' : ''}>${btnLabel}</button>
      `;
      const btn = row.querySelector('button')!;
      btn.onclick = () => {
        if (maxed) return;
        if (buy(save, i)) {
          justBoughtIdx = i;
          persistSave(save);
          sound.play(2);
          showToast(`${mods[i]} 升至 Lv.${save.mods[i]}`);
          renderShop();
          refreshMenu();
        } else if (lack > 0) {
          sound.play('ui_tap');
          showToast(`还差 ${lack} 金币，出摊赚金币后可升级`);
        }
      };
      list.appendChild(row);
    }
    const spent = spentModCoins(save);
    const refundBtn = $('btn-refund-shop');
    refundBtn.classList.toggle('hidden', spent <= 0);
    refundBtn.textContent = spent > 0 ? `退回 ${spent} 金币` : '无损退回金币';
    $('btn-start-from-shop').classList.toggle('hidden', !shopFromReceipt);
  }

  function renderBook() {
    const unlocked = save.book.filter(Boolean).length;
    $('book-progress').textContent = `${unlocked} / ${WEAPON_COUNT} · +${unlocked * 2}% 投喂`;
    const list = $('book-list');
    list.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const has = save.book[i];
      const weaponOpen = isWeaponUnlocked(save, i);
      const item = document.createElement('div');
      item.className = `book-item${has ? '' : ' locked'}`;
      const recipeHtml = `<div class="book-recipe">${ico(DISH_ICONS[i], 'ico-sm')}<span>${dishes[i]} Lv.${MAX_WEAPON_LV}</span><span style="opacity:.6">+</span>${ico(SPICE_ICONS[i], 'ico-sm')}<span>${spices[i]}</span></div>`;
      const unlockExtra = i === 6 ? `（${Math.min(200, save.totalFed)}/200）` : '';
      const unlockRow = !weaponOpen
        ? `<div class="book-unlock-pill">${ico(UI_ICONS.lock, 'ico-xs')} 主菜解锁：${WEAPON_UNLOCK_HINTS[i]}${unlockExtra}</div>`
        : '';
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
            <strong style="font-size:14px;display:flex;align-items:center;gap:6px;color:#dfd0c0">${ico(UI_ICONS.lock, 'ico-sm')} 未解锁招牌套餐</strong>
            <span style="font-size:11px;color:#b8a594">点亮后 +2% 投喂</span>
          </div>
          ${unlockRow}
          ${recipeHtml}
        `;
      }
      list.appendChild(item);
    }
  }

  function startRun() {
    sound.unlock();
    sound.play('ui_tap');
    if (pickCommitTimer) {
      window.clearTimeout(pickCommitTimer);
      pickCommitTimer = 0;
    }
    hideEquipTip();
    shopFromReceipt = false;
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
    game.enableRevivePrompt = true;
    paused = false;
    lastChoicesKey = '';
    lastSlotKey = '';
    lastOrderKey = '';
    choiceUnlockAt = 0;
    receiptShown = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
    lastOrderKey = '';
    victoryFxAccum = 0;
    victoryPopIdx = 0;
    movedInRun = false;
    dashedInRun = false;
    hintDismissed = false;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    keys.clear();
    updateHintText();
    const guide = $('touch-guide');
    guide.classList.remove('fade-out', 'step-dash');
    guide.classList.toggle('hidden', inputMode !== 'touch');
    setText($('touch-guide-label'), '滑动屏幕移动摊车');
    menuOverlay.classList.add('hidden');
    starterOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    bookOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    receiptOverlay.classList.add('hidden');
    receiptPreviewOverlay.classList.add('hidden');
    reviveOverlay.classList.add('hidden');
    levelOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    updateHud();
  }

  function goHome(openShopAfter = false) {
    if (pickCommitTimer) {
      window.clearTimeout(pickCommitTimer);
      pickCommitTimer = 0;
    }
    hideEquipTip();
    if (game) {
      for (const nw of game.newlyUnlocked) freshUnlockedWeapons.add(nw);
    }
    game = null;
    paused = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    starterOverlay.classList.add('hidden');
    hud.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    receiptOverlay.classList.add('hidden');
    receiptPreviewOverlay.classList.add('hidden');
    reviveOverlay.classList.add('hidden');
    levelOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    refreshMenu();
    if (openShopAfter) openShop(true);
  }

  function buildReceiptDataUrl(): { dataUrl: string; filename: string } | null {
    if (!game) return null;
    const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
    const heading = receiptHeading(game.result);
    const dmgReport = game.getDamageReport();
    const dmgRows = dmgReport.filter((r) => r.damage > 0);
    const showDiff = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id)).length > 1 || game.difficulty > 0;
    const rows: [string, string][] = [];
    if (showDiff) rows.push(['夜市档位', `${game.diffCfg.name} (${game.diffCfg.badge})`]);
    rows.push(['营业结果', game.result]);
    rows.push(['营业时长', formatDuration(game.time + game.overtime)]);
    rows.push(['喂饱食客', `${game.fed} 人`]);
    rows.push(['最高连喂', `${game.maxCombo} 连`]);
    if (game.perfectCount > 0) rows.push(['完美颠勺', `${game.perfectCount} 次`]);
    if (game.bursts > 0) rows.push(['锅气爆发', `${game.bursts} 次`]);
    rows.push(['王牌菜品', game.ace]);
    rows.push(['本局收入', `${game.coins} 金币`]);

    const tableTop = 186 + rows.length * 46;
    const tableEnd = tableTop + 72 + Math.max(1, dmgRows.length) * 32 + 10;
    const canvasHeight = Math.max(820, tableEnd + 224);
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = canvasHeight;
    const g = c.getContext('2d')!;
    const bg = isBlackGold ? '#1c1410' : '#faf5e8';
    g.fillStyle = '#0e0a08';
    g.fillRect(0, 0, c.width, c.height);

    // 锯齿热敏纸底板
    const tooth = 14;
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(16, 20);
    for (let x = 16; x < c.width - 16; x += tooth) {
      g.lineTo(x + tooth / 2, 10);
      g.lineTo(Math.min(c.width - 16, x + tooth), 20);
    }
    g.lineTo(c.width - 16, c.height - 20);
    for (let x = c.width - 16; x > 16; x -= tooth) {
      g.lineTo(x - tooth / 2, c.height - 10);
      g.lineTo(Math.max(16, x - tooth), c.height - 20);
    }
    g.closePath();
    g.fill();

    if (isBlackGold) {
      g.strokeStyle = '#ffd65a';
      g.lineWidth = 5;
      g.strokeRect(24, 28, c.width - 48, c.height - 56);
    }

    g.fillStyle = isBlackGold ? '#f7e2a8' : '#221c18';
    g.textAlign = 'center';
    g.font = 'bold 34px "PingFang SC", sans-serif';
    g.fillText(`${heading} [${game.grade}]`, 280, 82);
    g.fillStyle = isBlackGold ? '#d4bc84' : '#6e6258';
    g.font = '18px monospace';
    g.fillText(`营业时刻 ${formatNightClock(game.time)} · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`, 280, 118);

    g.strokeStyle = isBlackGold ? '#8a6d3b' : '#9d8f80';
    g.lineWidth = 2;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(54, 146);
    g.lineTo(506, 146);
    g.stroke();

    g.setLineDash([]);
    g.font = 'bold 21px "PingFang SC", sans-serif';
    rows.forEach(([k, v], idx) => {
      const y = 194 + idx * 46;
      g.fillStyle = isBlackGold ? '#d4bc84' : '#4e433a';
      g.textAlign = 'left';
      g.fillText(k, 58, y);
      g.fillStyle = isBlackGold ? '#fff4d6' : '#1b1410';
      g.textAlign = 'right';
      g.fillText(v, 502, y);
    });

    // 各菜品投喂输出明细（数值 + 占比 + 比例条）：完整导出到晒单小票，和结算页可展开面板一致
    g.strokeStyle = isBlackGold ? '#8a6d3b' : '#9d8f80';
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(54, tableTop);
    g.lineTo(506, tableTop);
    g.stroke();
    g.setLineDash([]);

    const loadout = game.weapons
      .map((lv, i) => (lv > 0 ? (lv === 6 ? `${packageNames[i]}` : `${DISH_SHORT_NAMES[i]}Lv.${lv}`) : ''))
      .filter(Boolean)
      .join(' · ');
    if (loadout) {
      g.fillStyle = isBlackGold ? '#f5dca0' : '#4e433a';
      g.textAlign = 'center';
      g.font = 'bold 15px "PingFang SC", sans-serif';
      g.fillText(`本局阵容：${loadout}`, 280, tableTop + 30);
    }

    const detailHeadY = tableTop + 60;
    g.fillStyle = isBlackGold ? '#ffd65a' : '#8a2b1d';
    g.textAlign = 'left';
    g.font = 'bold 14px "PingFang SC", sans-serif';
    g.fillText('各菜品投喂输出', 58, detailHeadY);
    g.textAlign = 'right';
    g.fillText(`总输出 ${formatDamageNum(game.totalDamage)}`, 502, detailHeadY);
    if (dmgRows.length === 0) {
      g.fillStyle = isBlackGold ? '#d4bc84' : '#6e6258';
      g.textAlign = 'center';
      g.font = '14px "PingFang SC", sans-serif';
      g.fillText('本局尚未造成投喂输出', 280, detailHeadY + 32);
    }
    dmgRows.forEach((r, idx) => {
      const y = detailHeadY + 30 + idx * 32;
      const barY = y + 6;
      g.textAlign = 'left';
      g.fillStyle = isBlackGold ? '#fff4d6' : '#221c18';
      g.font = 'bold 14px "PingFang SC", sans-serif';
      const tag = r.isAce ? '  [王牌]' : r.isEvo ? '  [招牌]' : '';
      g.fillText(`${r.name}${tag}`, 58, y);
      g.textAlign = 'right';
      g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
      g.fillText(`${formatDamageNum(r.damage)} · ${r.share.toFixed(1).replace(/\.0$/, '')}%`, 502, y);
      // 占比条
      g.fillStyle = isBlackGold ? 'rgba(255,255,255,0.12)' : 'rgba(34,28,24,0.12)';
      drawRoundBar(g, 58, barY, 444, 5, 2.5);
      g.fillStyle = isBlackGold ? '#ffd65a' : r.isAce ? '#dc2626' : '#e07a3d';
      drawRoundBar(g, 58, barY, Math.max(r.damage > 0 ? 10 : 0, (444 * Math.min(100, r.share)) / 100), 5, 2.5);
    });

    // 称号红印章
    const stampY = tableEnd + 38;
    g.save();
    g.translate(280, stampY);
    g.rotate(-0.04);
    g.strokeStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.lineWidth = 4;
    g.strokeRect(-162, -32, 324, 64);
    g.fillStyle = isBlackGold ? '#ffd65a' : '#c9372c';
    g.textAlign = 'center';
    g.font = 'bold 27px "PingFang SC", sans-serif';
    g.fillText(game.title, 0, 10);
    g.restore();

    // 底部条形码
    g.fillStyle = isBlackGold ? '#ffd65a' : '#221c18';
    const bars = [2, 3, 4, 2, 1, 3, 2, 5, 2, 2, 3, 1, 4, 2, 2, 3, 1, 4, 2, 3, 2, 2, 5, 1, 3, 2, 4, 2, 1, 3, 2, 4];
    let bx = 94;
    const barTop = stampY + 56;
    bars.forEach((w, idx) => {
      if (idx % 2 === 0) g.fillRect(bx, barTop, w * 4, 34);
      bx += w * 4 + 3;
    });

    g.fillStyle = isBlackGold ? '#d4bc84' : '#7c6f64';
    g.textAlign = 'center';
    g.font = '17px "PingFang SC", sans-serif';
    g.fillText('夜市颠勺王 · 欢迎明天继续来吃', 280, barTop + 72);

    return {
      dataUrl: c.toDataURL('image/png'),
      filename: `${heading}-${Date.now()}.png`,
    };
  }

  function openReceiptPreview() {
    const built = buildReceiptDataUrl();
    if (!built) return;
    lastReceiptDataUrl = built.dataUrl;
    lastReceiptName = built.filename;
    const img = $('receipt-preview-img') as HTMLImageElement;
    img.src = built.dataUrl;
    const isTouch = inputMode === 'touch';
    $('receipt-preview-tip').textContent = isTouch
      ? '长按下方小票保存到相册'
      : '右键小票或点击下载保存图片';
    $('btn-download-receipt').classList.toggle('hidden', isTouch);
    $('receipt-preview-actions').style.gridTemplateColumns = isTouch ? '1fr' : '1fr 1fr';
    receiptPreviewOverlay.classList.remove('hidden');
  }

  function closeReceiptPreview(silent = false) {
    if (!silent) sound.play('ui_tap');
    receiptPreviewOverlay.classList.add('hidden');
  }

  function triggerDirectDownload() {
    if (!lastReceiptDataUrl) return;
    sound.play('ui_tap');
    const a = document.createElement('a');
    a.href = lastReceiptDataUrl;
    a.download = lastReceiptName;
    a.click();
    showToast('高清小票已保存到本地');
  }

  $('btn-start').onclick = startRun;
  $('btn-again').onclick = startRun;
  $('btn-home-receipt').onclick = () => {
    sound.play('ui_tap');
    goHome(false);
  };
  $('btn-upgrade-receipt').onclick = () => goHome(true);
  $('btn-start-from-shop').onclick = startRun;
  $('btn-refund-shop').onclick = () => {
    const refunded = refundMods(save);
    if (refunded <= 0) return;
    justBoughtIdx = -1;
    persistSave(save);
    sound.play('refund');
    showToast(`已无损退回 ${refunded} 金币`);
    renderShop();
    refreshMenu();
  };
  $('tab-book-recipes').onclick = () => {
    sound.play('ui_tap');
    setBookTab('recipes');
  };
  $('tab-book-city').onclick = () => {
    sound.play('ui_tap');
    setBookTab('city');
  };
  $('btn-toggle-damage').onclick = () => {
    sound.play('ui_tap');
    const panel = $('rc-damage-panel');
    const btn = $('btn-toggle-damage');
    const summary = $('rc-dmg-summary');
    const willOpen = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !willOpen);
    btn.classList.toggle('open', willOpen);
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) {
      summary.textContent = '收起菜品输出明细';
    } else if (game) {
      const topRow = game.getDamageReport()[0];
      summary.textContent =
        topRow && game.totalDamage > 0
          ? `查看菜品输出明细 · ${DISH_SHORT_NAMES[topRow.id]} ${Math.round(topRow.share)}%`
          : '查看菜品输出明细';
    }
  };
  victoryOverlay.onclick = () => {
    if (victoryPhase === 'playing') {
      sound.play('ui_tap');
      victoryPhase = 'done';
      victoryTimer = 0;
      victoryOverlay.classList.add('hidden');
      updateHud();
    }
  };
  function renderRank() {
    const list = $('rank-list');
    const records = platform.loadLocalRank();
    const wxNote = platform.isWechat()
      ? '<div class="book-banner">已同步微信好友排行榜 · 本机历史巅峰记录</div>'
      : '';
    if (!records.length) {
      list.innerHTML = `${wxNote}<div style="text-align:center;color:#cbb7a3;font-size:13px;padding:24px 0">还没有营业记录，快出摊抢占夜市榜首！</div>`;
      return;
    }
    list.innerHTML =
      wxNote +
      records
        .map((r, idx) => {
          const rankCls = idx === 0 ? ' top1' : idx === 1 ? ' top2' : idx === 2 ? ' top3' : '';
          return `
      <div class="rank-item">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <span class="rank-idx${rankCls}">${idx + 1}</span>
          <div style="min-width:0">
            <div style="font-weight:900;color:#fff4dc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.title} <span style="color:#ffd65a;font-size:11px">${r.grade}</span></div>
            <div style="font-size:11px;color:#cbb7a3">${DIFFICULTIES[r.difficulty]?.name ?? '夜市试营业'}</div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div style="font-weight:900;color:#ffd65a">喂饱 ${r.fed} 人</div>
          <div style="font-size:11px;color:#cbb7a3">${r.coins} 金币</div>
        </div>
      </div>`;
        })
        .join('');
  }

  $('btn-rank').onclick = () => {
    sound.play('ui_tap');
    renderRank();
    rankOverlay.classList.remove('hidden');
  };
  const closeRank = (silent = false) => {
    if (!silent) sound.play('ui_tap');
    rankOverlay.classList.add('hidden');
  };
  $('btn-close-rank').onclick = () => closeRank();
  $('btn-close-rank-x').onclick = () => closeRank();
  rankOverlay.addEventListener('click', (e) => {
    if (e.target === rankOverlay) closeRank();
  });

  $('btn-age-tip').onclick = () => {
    sound.play('ui_tap');
    ageOverlay.classList.remove('hidden');
  };
  const closeAge = (silent = false) => {
    if (!silent) sound.play('ui_tap');
    ageOverlay.classList.add('hidden');
  };
  $('btn-close-age').onclick = () => closeAge();
  $('btn-close-age-x').onclick = () => closeAge();
  ageOverlay.addEventListener('click', (e) => {
    if (e.target === ageOverlay) closeAge();
  });

  const skipRevive = () => {
    if (!game || !game.pendingRevive) return;
    sound.play('ui_tap');
    reviveOverlay.classList.add('hidden');
    game.declineRevive();
    updateHud();
  };
  $('btn-revive-go').onclick = () => {
    if (!game || !game.pendingRevive) return;
    sound.unlock();
    sound.play('ui_tap');
    platform.requestReward('revive', '我快在《夜市颠勺王》忙不过来了，快来帮我加把火回满耐心！', () => {
      if (game && game.revive()) {
        reviveOverlay.classList.add('hidden');
        updateHud();
      }
    });
  };
  $('btn-revive-skip').onclick = skipRevive;
  $('btn-close-revive-x').onclick = skipRevive;

  $('btn-double-coins').onclick = () => {
    if (!game || game.doubleClaimed || game.coins <= 0) return;
    sound.unlock();
    sound.play('ui_tap');
    const baseCoins = game.coins;
    platform.requestReward('double_coins', `我在《夜市颠勺王》一局喂饱 ${game.fed} 人，帮我翻倍今夜营业额！`, () => {
      if (game && game.claimDoubleCoins()) {
        $('rc-coins').textContent = `${game.coins} 金币 (×2)`;
        $('btn-double-coins').classList.add('hidden');
        $('btn-upgrade-receipt').classList.toggle('hidden', !hasAffordableUpgrade());
        showToast(`营业额翻倍！额外入账 +${baseCoins} 金币`);
      }
    });
  };

  $('btn-save-receipt').onclick = () => {
    sound.play('ui_tap');
    if (game && platform.isWechat()) {
      platform.shareResult(`我在《夜市颠勺王》荣获「${game.title}」(${game.grade})，一局喂饱 ${game.fed} 人！`);
    }
    if (inputMode === 'keyboard' && !platform.isWechat()) {
      const built = buildReceiptDataUrl();
      if (built) {
        lastReceiptDataUrl = built.dataUrl;
        lastReceiptName = built.filename;
        triggerDirectDownload();
        return;
      }
    }
    openReceiptPreview();
  };
  $('btn-download-receipt').onclick = triggerDirectDownload;
  $('btn-close-receipt-preview').onclick = () => closeReceiptPreview();
  $('btn-close-receipt-preview-x').onclick = () => closeReceiptPreview();
  receiptPreviewOverlay.addEventListener('click', (e) => {
    if (e.target === receiptPreviewOverlay) closeReceiptPreview();
  });
  $('btn-shop').onclick = () => openShop(false);
  $('btn-close-shop').onclick = () => closeShop();
  $('btn-close-shop-x').onclick = () => closeShop();
  shopOverlay.addEventListener('click', (e) => {
    if (e.target === shopOverlay) closeShop();
  });

  $('btn-book').onclick = openBook;
  $('btn-close-book').onclick = () => closeBook();
  $('btn-close-book-x').onclick = () => closeBook();
  bookOverlay.addEventListener('click', (e) => {
    if (e.target === bookOverlay) closeBook();
  });
  $('btn-starter-pick').onclick = openStarterPicker;
  $('btn-close-starter').onclick = () => closeStarterPicker();
  $('btn-close-starter-x').onclick = () => closeStarterPicker();
  starterOverlay.addEventListener('click', (e) => {
    if (e.target === starterOverlay) closeStarterPicker();
  });
  pauseOverlay.addEventListener('click', (e) => {
    if (e.target === pauseOverlay) closePause();
  });
  // 桌面宽屏点击舞台两侧暗区统一关闭全部可收回弹窗
  app.addEventListener('click', (e) => {
    if (e.target !== app) return;
    if (!receiptPreviewOverlay.classList.contains('hidden')) closeReceiptPreview();
    else if (!starterOverlay.classList.contains('hidden')) closeStarterPicker();
    else if (!ageOverlay.classList.contains('hidden')) closeAge();
    else if (!rankOverlay.classList.contains('hidden')) closeRank();
    else if (!shopOverlay.classList.contains('hidden')) closeShop();
    else if (!bookOverlay.classList.contains('hidden')) closeBook();
    else if (paused) closePause();
  });

  $('btn-mute').onclick = toggleMute;
  $('btn-mute-menu').onclick = toggleMute;
  $('btn-mute-pause').onclick = toggleMute;
  $('btn-pause').onclick = () => {
    sound.play('ui_tap');
    openPause();
  };
  $('btn-resume').onclick = () => closePause();
  $('btn-close-pause').onclick = () => closePause();
  $('btn-restart-pause').onclick = () => {
    const banked = game ? game.bankRunProgress() : 0;
    startRun();
    if (banked > 0) showToast(`上局 +${banked} 金币已自动入账`);
  };
  $('btn-home-pause').onclick = () => {
    sound.play('ui_tap');
    const banked = game ? game.bankRunProgress() : 0;
    goHome(false);
    if (banked > 0) showToast(`本局 +${banked} 金币已自动入账`);
  };

  function commitChoice(cid: number, cardEl?: HTMLElement) {
    if (!game || !game.choices.length || performance.now() < choiceUnlockAt || pickCommitTimer) return;
    sound.unlock();
    const list = $('choice-list');
    const chosen = cardEl ?? (list.children[game.choices.indexOf(cid)] as HTMLElement | undefined);
    if (chosen) {
      chosen.classList.add('picked');
      Array.from(list.children).forEach((el) => {
        if (el !== chosen) el.classList.add('dimmed');
      });
      sound.play('ui_tap');
      pickCommitTimer = window.setTimeout(() => {
        pickCommitTimer = 0;
        if (!game) return;
        game.choose(cid);
        updateHud();
      }, 140);
    } else {
      game.choose(cid);
      updateHud();
    }
  }

  function doReroll() {
    if (!game || !game.choices.length || performance.now() < choiceUnlockAt || pickCommitTimer) return;
    sound.unlock();
    const afterReroll = () => {
      if (!game) return;
      const tiers = game.choices.map((c) => game!.tierOf(c));
      if (tiers.includes('prism')) {
        setTimeout(() => sound.play('hex_reveal_prism'), 160);
      } else if (tiers.includes('gold')) {
        setTimeout(() => sound.play('hex_reveal_gold'), 160);
      }
      lastChoicesKey = '';
      updateHud();
    };
    if (game.rerolls > 0) {
      if (game.reroll()) afterReroll();
      return;
    }
    if (game.adRerollsLeft > 0) {
      platform.requestReward('reroll', '来《夜市颠勺王》帮我刷新一手招牌菜牌！', () => {
        if (game && game.grantAdReroll()) {
          showToast('菜牌已刷新！');
          afterReroll();
        }
      });
    }
  }
  $('btn-reroll').onclick = doReroll;

  $('btn-settle-pause').onclick = () => {
    if (!game) return;
    sound.play('ui_tap');
    paused = false;
    pauseOverlay.classList.add('hidden');
    game.finish('提前打烊');
    updateHud();
  };

  function triggerDash() {
    if (!game || paused || game.result || game.choices.length || game.pendingRevive) return;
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

  $('order-offers').addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-order-id]');
    if (!target || !game) return;
    const id = Number(target.dataset.orderId);
    if (game.acceptOrder(id)) updateHud();
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    setInputMode('keyboard');
    keys.add(k);
    if ((e.code === 'Space' || k === 'shift') && game && !paused && !game.result && !game.choices.length && !game.pendingRevive) {
      e.preventDefault();
      triggerDash();
      return;
    }
    if (game && game.choices.length && performance.now() >= choiceUnlockAt) {
      if (k === '1' || k === '2' || k === '3') {
        const choice = game.choices[Number(k) - 1];
        if (choice !== undefined) commitChoice(choice);
      } else if (k === 'r' && (game.rerolls > 0 || game.adRerollsLeft > 0)) {
        doReroll();
      }
      return;
    }
    if (k === 'enter' || e.code === 'Space') {
      const noSubModal =
        starterOverlay.classList.contains('hidden') &&
        shopOverlay.classList.contains('hidden') &&
        bookOverlay.classList.contains('hidden') &&
        rankOverlay.classList.contains('hidden') &&
        ageOverlay.classList.contains('hidden') &&
        receiptPreviewOverlay.classList.contains('hidden');
      if (!menuOverlay.classList.contains('hidden') && noSubModal) {
        e.preventDefault();
        startRun();
        return;
      }
      if (!receiptOverlay.classList.contains('hidden') && receiptPreviewOverlay.classList.contains('hidden')) {
        e.preventDefault();
        startRun();
        return;
      }
      if (paused && k === 'enter') {
        e.preventDefault();
        closePause();
        return;
      }
    }
    if (k === 'escape') {
      if (!receiptPreviewOverlay.classList.contains('hidden')) {
        closeReceiptPreview();
      } else if (!starterOverlay.classList.contains('hidden')) {
        closeStarterPicker();
      } else if (!ageOverlay.classList.contains('hidden')) {
        closeAge();
      } else if (!rankOverlay.classList.contains('hidden')) {
        closeRank();
      } else if (!shopOverlay.classList.contains('hidden')) {
        closeShop();
      } else if (!bookOverlay.classList.contains('hidden')) {
        closeBook();
      } else if (!reviveOverlay.classList.contains('hidden')) {
        skipRevive();
      } else if (paused) {
        closePause();
      } else if (game && !game.result && !game.choices.length && victoryPhase !== 'playing') {
        openPause();
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  // 切后台或窗口失焦时自动暂停，保护战斗中不掉血（排除复活与胜利烟花防止弹窗叠罗汉）
  const autoPauseIfPlaying = () => {
    if (game && !paused && !game.result && !game.choices.length && !game.pendingRevive && victoryPhase !== 'playing') {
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
    hideEquipTip();
    if (e.pointerType === 'touch') setInputMode('touch');
    if (!game || paused || game.result || game.choices.length || game.pendingRevive) return;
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

  $('hud-equip-tip').addEventListener('click', (e) => {
    e.stopPropagation();
    hideEquipTip();
  });

  function renderLoadoutIcons(target: HTMLElement, g: Game, interactive = false, showEmptySlots = false) {
    const eqW: { i: number; lv: number }[] = [];
    const eqP: { i: number; lv: number }[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) {
      if (g.weapons[i] > 0) eqW.push({ i, lv: g.weapons[i] });
      if (g.passives[i] > 0) eqP.push({ i, lv: g.passives[i] });
    }
    target.innerHTML = '';
    const appendCell = (kind: 'w' | 'p', id: number, lv: number) => {
      const isEvo = kind === 'w' && lv === 6;
      const cell = document.createElement(interactive ? 'button' : 'div');
      if (interactive) (cell as HTMLButtonElement).type = 'button';
      cell.className = `equip-cell${kind === 'p' ? ' spice' : ''}${isEvo ? ' evo' : ''}`;
      const name = kind === 'w' ? (isEvo ? packageNames[id] : dishes[id]) : spices[id];
      const detail =
        kind === 'w'
          ? isEvo
            ? packageEffects[id]
            : DISH_ROLES[id]
          : effects[id];
      cell.title = `${name} · ${detail}`;
      cell.innerHTML = `${ico(kind === 'w' ? DISH_ICONS[id] : SPICE_ICONS[id], kind === 'w' ? 'ico-sm' : 'ico-xs')}<span class="equip-lv">${isEvo ? '满' : lv}</span>`;
      if (interactive) {
        const key = `${kind}_${id}`;
        cell.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        cell.onclick = (ev) => {
          ev.stopPropagation();
          sound.play('ui_tap');
          if (activeEquipTipKey === key) {
            hideEquipTip();
            return;
          }
          hideEquipTip();
          activeEquipTipKey = key;
          cell.classList.add('active-tip');
          const tip = $('hud-equip-tip');
          tip.innerHTML = `${name} ${isEvo ? '招牌套餐' : `Lv.${lv}`}<span>${detail}</span>`;
          tip.classList.remove('hidden');
          equipTipTimer = window.setTimeout(hideEquipTip, 2800);
        };
      }
      target.appendChild(cell);
    };
    for (const it of eqW) appendCell('w', it.i, it.lv);
    if (showEmptySlots) {
      for (let k = eqW.length; k < MAX_SLOTS; k++) {
        const emp = document.createElement('div');
        emp.className = 'equip-cell empty';
        emp.title = '空主菜槽位';
        target.appendChild(emp);
      }
    }
    if ((eqW.length || showEmptySlots) && (eqP.length || showEmptySlots)) {
      const div = document.createElement('span');
      div.className = 'equip-div';
      target.appendChild(div);
    }
    for (const it of eqP) appendCell('p', it.i, it.lv);
    if (showEmptySlots) {
      for (let k = eqP.length; k < MAX_SLOTS; k++) {
        const emp = document.createElement('div');
        emp.className = 'equip-cell spice empty';
        emp.title = '空调料槽位';
        target.appendChild(emp);
      }
    }
  }

  function updateHud() {
    if (!game) return;
    const clockEl = $('hud-clock');
    const clockTxt = $('hud-clock-txt');
    if (game.boss && game.boss.life > 0) {
      clockEl.classList.add('boss-time');
      setText(clockTxt, `决战 ${formatDuration(game.overtime)}`);
    } else {
      clockEl.classList.remove('boss-time');
      const remain = Math.max(0, BOSS_SPAWN_TIME - game.time);
      setText(clockTxt, formatDuration(remain));
    }
    // 高频更新数值只改文本节点，避免每 60ms 重新解析 innerHTML 并重建金币图标
    setText($('hud-fed'), `${game.fed}`);
    setText($('hud-coins'), `${game.coins}`);
    setText($('txt-lv'), `Lv.${game.level}`);

    const xpPct = Math.max(0, Math.min(100, (game.xp / game.need) * 100));
    $('bar-xp').style.width = `${xpPct}%`;
    $('xp-strip').classList.toggle('near', xpPct >= 80);

    const hpPct = Math.max(0, Math.min(100, (game.hp / game.max) * 100));
    $('bar-hp').style.width = `${hpPct}%`;
    const shieldTxt = game.shield > 0 ? ` +盾${Math.ceil(game.shield)}` : '';
    setText($('txt-hp'), `耐心 ${Math.ceil(game.hp)}/${game.max}${shieldTxt}`);

    const heatPct = game.fever > 0 ? Math.min(100, (game.fever / 8) * 100) : Math.min(100, (game.heat / game.heatThreshold) * 100);
    $('bar-heat').style.width = `${heatPct}%`;
    setText($('txt-heat'), game.fever > 0 ? `锅气爆发 ${game.fever.toFixed(1)}s` : `锅气 ${Math.floor(heatPct)}%`);

    const bossWrap = $('boss-wrap');
    if (game.boss && game.boss.life > 0) {
      bossWrap.classList.remove('hidden');
      const fedPct = Math.max(0, Math.min(100, (1 - game.boss.hp / Math.max(1, game.boss.maxHp)) * 100));
      $('bar-boss').style.width = `${fedPct}%`;
      const phaseTag = game.bossPhase === 2 ? '二阶段嘴硬' : '一阶段挑刺';
      setText($('txt-boss'), `500万粉博主 (${phaseTag}) · 喂服 ${Math.floor(fedPct)}%`);
    } else {
      bossWrap.classList.add('hidden');
    }

    // 仅渲染已装备槽位，且变化时才更新 DOM（支持轻触看详情、再点收回）
    const slotKey = `${game.weapons.join(',')}|${game.passives.join(',')}`;
    if (slotKey !== lastSlotKey) {
      lastSlotKey = slotKey;
      renderLoadoutIcons($('hud-slots'), game, true, false);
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
    if (synHtml !== lastSynHtml) {
      lastSynHtml = synHtml;
      synEl.innerHTML = synHtml;
    }

    // 颠勺滑步按钮与环形冷却进度环
    const dashBtn = $('btn-dash');
    const dashSub = $('dash-sub');
    const ringFg = $('dash-ring-fg');
    const ringLen = 245.04;
    if (game.dashCd > 0) {
      dashBtn.classList.add('cooling');
      dashBtn.classList.remove('perfect-ready');
      setText(dashSub, `${game.dashCd.toFixed(1)}s`);
      const ratio = Math.max(0, Math.min(1, game.dashCd / Math.max(0.1, game.dashMaxCd)));
      ringFg.setAttribute('stroke-dashoffset', (ringLen * ratio).toFixed(1));
    } else if (game.canPerfectDash) {
      dashBtn.classList.remove('cooling');
      dashBtn.classList.add('perfect-ready');
      setText(dashSub, '完美!');
      ringFg.setAttribute('stroke-dashoffset', '0');
    } else {
      dashBtn.classList.remove('cooling');
      dashBtn.classList.remove('perfect-ready');
      setText(dashSub, inputMode === 'keyboard' ? '空格' : '就绪');
      ringFg.setAttribute('stroke-dashoffset', '0');
    }

    // 开局单条顺序引导（触屏）：先滑动走位，再指向右下角颠勺冲刺；完成或 6 秒后自动淡出
    const touchGuide = $('touch-guide');
    const guideLabel = $('touch-guide-label');
    if (inputMode === 'touch' && !game.choices.length && !game.result) {
      if (dashedInRun || game.time > 6 || hintDismissed) {
        hintDismissed = true;
        touchGuide.classList.add('fade-out');
      } else {
        touchGuide.classList.remove('hidden', 'fade-out');
        if (movedInRun) {
          touchGuide.classList.add('step-dash');
          setText(guideLabel, '点右下角「颠勺」冲刺');
        } else {
          touchGuide.classList.remove('step-dash');
          setText(guideLabel, '滑动屏幕移动摊车');
        }
      }
    } else {
      touchGuide.classList.add('hidden');
    }

    // 键盘端底部操作提示在上手后自动淡出，把底部视野还给战场
    if (inputMode === 'keyboard' && !hintDismissed && ((movedInRun && dashedInRun) || (movedInRun && game.time > 5) || game.time > 9)) {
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

    // 临时订单：短周期二选一，不暂停战斗，完成后立刻返还金币、锅气或赏菜
    const orderDock = $('order-dock');
    const orderOffersEl = $('order-offers');
    const orderActiveEl = $('order-active');
    const orderClock = $('order-clock');
    const activeOrder = game.activeOrder;
    const orderKey = game.orderChoices.length
      ? `offers:${game.orderChoices.join(',')}`
      : activeOrder
        ? `active:${activeOrder.id}`
        : '';
    if (orderKey !== lastOrderKey) {
      lastOrderKey = orderKey;
      if (game.orderChoices.length) {
        orderOffersEl.innerHTML = game.orderChoices
          .map((id) => ORDER_OFFERS.find((o) => o.id === id))
          .filter((o): o is (typeof ORDER_OFFERS)[number] => !!o)
          .map((o) => {
            const reward = [`+${Math.round(o.rewardCoins * game!.diffCfg.coinMul)} 金币`, o.rewardBoxes ? `+${o.rewardBoxes} 赏菜` : '', o.rewardHeat ? `锅气 +${o.rewardHeat}` : '']
              .filter(Boolean)
              .join(' · ');
            return `<button class="order-card" type="button" data-order-id="${o.id}" aria-label="接下订单 ${o.name}"><span class="order-card-name">${o.name}</span><span class="order-card-desc">${o.desc}</span><span class="order-card-reward">${reward}</span></button>`;
          })
          .join('');
      } else {
        orderOffersEl.innerHTML = '';
      }
    }
    if (game.orderChoices.length) {
      orderDock.classList.remove('hidden');
      orderOffersEl.classList.remove('hidden');
      orderActiveEl.classList.add('hidden');
      setText(orderClock, `自动接单 ${Math.max(1, Math.ceil(game.orderOfferTimer))}s`);
    } else if (activeOrder) {
      orderDock.classList.remove('hidden');
      orderOffersEl.classList.add('hidden');
      orderActiveEl.classList.remove('hidden');
      setText($('order-active-name'), activeOrder.name);
      setText($('order-active-desc'), activeOrder.desc);
      setText($('order-active-progress'), `${activeOrder.progress}/${activeOrder.target} · ${Math.max(0, Math.ceil(activeOrder.timeLeft))}s`);
      setText(orderClock, '进行中');
    } else {
      orderDock.classList.add('hidden');
      orderOffersEl.classList.add('hidden');
      orderActiveEl.classList.add('hidden');
    }

    // 顶部固定单一消息位：博主挑衅 > 经营播报 > Boss 二阶段弹幕，同一时刻只显示一条
    const notice = $('hud-notice');
    const rival = $('rival-banner');
    const danmakuEl = $('boss-danmaku');
    const secToRush = 45 - (game.time % 45);
    let noticeText = '';
    if (game.messageTime > 0 && game.notice) {
      noticeText = game.notice;
    } else if (game.banquet) {
      noticeText = `团建大圆桌 · ${game.banquet.progress.toFixed(1)}/${game.banquet.need}s (剩 ${Math.ceil(game.banquet.timeLeft)}s)`;
    } else if (game.rush > 0) {
      noticeText = `夜宵高峰 · 剩 ${Math.ceil(game.rush)}s`;
    } else if (game.time > 10 && game.time < BOSS_SPAWN_TIME - 5 && secToRush <= 3) {
      noticeText = `夜宵高峰 ${Math.ceil(secToRush)} 秒后涌来！`;
    }
    if (game.tauntTime > 0 && game.tauntBanner) {
      setText($('rival-text'), game.tauntBanner);
      rival.classList.remove('hidden');
      notice.classList.add('hidden');
      danmakuEl.classList.add('hidden');
      lastDanmakuIdx = -1;
    } else {
      rival.classList.add('hidden');
      if (noticeText) {
        setText(notice, noticeText);
        notice.classList.remove('hidden');
        danmakuEl.classList.add('hidden');
        lastDanmakuIdx = -1;
      } else {
        notice.classList.add('hidden');
        if (game.boss && game.boss.life > 0 && game.bossPhase === 2) {
          danmakuEl.classList.remove('hidden');
          const idx = Math.floor(game.overtime * 0.45) % BOSS_DANMAKU.length;
          const danmakuItem = $('danmaku-item');
          if (idx !== lastDanmakuIdx) {
            lastDanmakuIdx = idx;
            danmakuItem.textContent = BOSS_DANMAKU[idx];
          }
          const pct = ((game.overtime * 42) % 130) - 20;
          danmakuItem.style.right = `${pct.toFixed(1)}%`;
        } else {
          danmakuEl.classList.add('hidden');
          lastDanmakuIdx = -1;
        }
      }
    }

    const choicesKey = `${game.choices.join(',')}|${game.rerolls}|${game.adRerollsLeft}|${inputMode}`;
    if (choicesKey !== lastChoicesKey) {
      const wasHidden = levelOverlay.classList.contains('hidden');
      lastChoicesKey = choicesKey;
      if (game.choices.length) {
        hideEquipTip();
        if (wasHidden) choiceUnlockAt = performance.now() + 260;
        $('level-title').textContent = game.chest ? '大胃王赏菜' : '添菜上新';
        $('level-badge').textContent = `Lv.${game.level}`;
        renderLoadoutIcons($('level-loadout'), game, false, true);

        const rerollSvg =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M16 16h5v5"/></svg>';
        const rerollBtn = $('btn-reroll') as HTMLButtonElement;
        const rKeyHint = inputMode === 'keyboard' ? '<span class="key-cap">R</span>' : '';
        if (game.rerolls > 0) {
          rerollBtn.classList.remove('hidden', 'ad-reroll');
          rerollBtn.innerHTML = `${rerollSvg}<span>换一批</span><span class="reroll-count">${game.rerolls}</span>${rKeyHint}`;
          rerollBtn.setAttribute('aria-label', `换一批菜牌，剩余 ${game.rerolls} 次`);
        } else if (game.adRerollsLeft > 0) {
          const rMode = platform.rewardMode('reroll');
          const rLabel = rMode === 'ad' ? '看短片再换' : rMode === 'share' ? '分享再换' : '再换一批';
          rerollBtn.classList.remove('hidden');
          rerollBtn.classList.add('ad-reroll');
          rerollBtn.innerHTML = `${rerollSvg}<span>${rLabel}</span><span class="reroll-count">${game.adRerollsLeft}</span>${rKeyHint}`;
          rerollBtn.setAttribute('aria-label', `${rLabel}，剩余 ${game.adRerollsLeft} 次`);
        } else {
          rerollBtn.classList.add('hidden');
          rerollBtn.classList.remove('ad-reroll');
        }

        const list = $('choice-list');
        list.innerHTML = '';
        game.choices.forEach((cid, idx) => {
          const m = CHOICE_META(game!, cid);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `choice-card tier-${m.tier}`;
          const keyHint = inputMode === 'keyboard' ? `<span class="key-cap card-key-corner">${idx + 1}</span>` : '';
          card.innerHTML = `
            <span class="card-sheen" aria-hidden="true"></span>
            ${keyHint}
            <div class="choice-badge">${m.badge}</div>
            <div class="choice-ico-wrap"><div class="choice-ico">${ico(m.icon, 'ico-lg')}</div></div>
            <div class="choice-name">${m.title}</div>
            <div class="card-rule"></div>
            <div class="choice-desc">${m.desc}</div>
          `;
          card.onmouseenter = () => sound.play('hex_hover');
          card.onclick = () => commitChoice(cid, card);
          list.appendChild(card);
        });
        levelOverlay.classList.remove('hidden');
      } else {
        levelOverlay.classList.add('hidden');
      }
    }

    // 倒地续摊弹窗（按运行环境自动匹配激励文案）
    if (game.pendingRevive) {
      const mode = platform.rewardMode('revive');
      const goLabel = mode === 'ad' ? '看短片 · 免费续摊' : mode === 'share' ? '分享好友 · 免费续摊' : '再添一把火 · 免费续摊';
      const goBtn = $('btn-revive-go');
      const expected = `${ico(UI_ICONS.fire, 'ico-md')} ${goLabel}`;
      if (goBtn.innerHTML !== expected) goBtn.innerHTML = expected;
    }
    reviveOverlay.classList.toggle('hidden', !game.pendingRevive);

    // 喂服 500 万粉毒舌博主：先放 1.35 秒慢镜烟花终结演出，再顺滑拉出夜市销冠小票
    if (game.result === '夜市销冠' && victoryPhase === 'idle' && !receiptShown) {
      victoryPhase = 'playing';
      victoryTimer = 1.35;
      victoryFxAccum = 0;
      victoryPopIdx = 0;
      game.camZoomPulse = 0.085;
      sound.play('victory');
      const bx = game.boss ? game.boss.x : game.player.x;
      const by = game.boss ? game.boss.y : game.player.y - 60;
      fx.emitFirework(bx, by);
      fx.emitFirework(game.player.x - 110, game.player.y - 90);
      fx.emitFirework(game.player.x + 110, game.player.y - 90);
      game.popup({ x: bx, y: by - 20 }, CURRENT_CITY.bossFeedPopup, '#ffe066', -3, true);
      victoryOverlay.classList.remove('hidden');
      hud.classList.add('hidden');
    }

    if (game.result && !receiptShown && victoryPhase !== 'playing') {
      receiptShown = true;
      hideEquipTip();
      victoryOverlay.classList.add('hidden');
      reviveOverlay.classList.add('hidden');
      for (const nw of game.newlyUnlocked) freshUnlockedWeapons.add(nw);
      platform.reportScore({
        fed: game.fed,
        coins: game.coins,
        grade: game.grade,
        difficulty: game.difficulty,
        title: game.title,
      });
      const card = $('receipt-card');
      const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
      card.classList.toggle('black-gold', isBlackGold);
      const showDiffRow = DIFFICULTIES.filter((d) => isDifficultyUnlocked(save, d.id)).length > 1 || game.difficulty > 0;
      $('rc-row-diff').classList.toggle('hidden', !showDiffRow);
      $('rc-row-perfect').classList.toggle('hidden', game.perfectCount <= 0);
      $('rc-row-fever').classList.toggle('hidden', game.bursts <= 0);

      $('rc-heading').textContent = receiptHeading(game.result);
      $('rc-grade').textContent = game.grade;
      $('rc-diff').textContent = `${game.diffCfg.name} (${game.diffCfg.badge})`;
      $('rc-sub').textContent = `营业时刻 ${formatNightClock(game.time)} · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}`;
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

      // 菜品输出明细与占比（默认折叠保小票清爽，一键展开复盘各菜真实贡献）
      const dmgReport = game.getDamageReport();
      const totalDmg = game.totalDamage;
      const dmgPanel = $('rc-damage-panel');
      const dmgToggle = $('btn-toggle-damage');
      const dmgSummary = $('rc-dmg-summary');
      dmgPanel.classList.add('hidden');
      dmgToggle.classList.remove('open');
      dmgToggle.setAttribute('aria-expanded', 'false');
      const topRow = dmgReport[0];
      if (topRow && totalDmg > 0) {
        dmgSummary.textContent = `查看菜品输出明细 · ${DISH_SHORT_NAMES[topRow.id]} ${Math.round(topRow.share)}%`;
      } else {
        dmgSummary.textContent = '查看菜品输出明细';
      }
      if (dmgReport.length > 0) {
        const itemsHtml = dmgReport
          .map((r) => {
            const pctStr = totalDmg > 0 ? `${r.share.toFixed(1).replace(/\.0$/, '')}%` : '0%';
            const barW = totalDmg > 0 ? Math.max(r.damage > 0 ? 4 : 0, Math.min(100, r.share)) : 0;
            const badge = r.isAce
              ? '<span class="r-dmg-tag">王牌</span>'
              : r.isEvo
                ? '<span class="r-dmg-tag evo">招牌</span>'
                : '';
            return `
              <div class="r-dmg-item">
                <div class="r-dmg-top">
                  <span class="r-dmg-name">${ico(DISH_ICONS[r.id], 'ico-xs')}<span>${r.name}</span>${badge}</span>
                  <span class="r-dmg-val">${formatDamageNum(r.damage)}<span class="r-dmg-pct">${pctStr}</span></span>
                </div>
                <div class="r-dmg-track"><div class="r-dmg-fill${r.isAce ? ' ace' : ''}" style="width:${barW}%"></div></div>
              </div>
            `;
          })
          .join('');
        dmgPanel.innerHTML = `
          <div class="r-dmg-head"><span>各菜品投喂输出明细</span><span>总输出 ${formatDamageNum(totalDmg)}</span></div>
          ${itemsHtml}
        `;
        dmgToggle.classList.remove('hidden');
      } else {
        dmgToggle.classList.add('hidden');
      }

      // 新点亮图鉴 / 首通喜报徽章
      const newBooks = save.book.filter(Boolean).length - runStartBookCount;
      const firstClear = game.result === '夜市销冠' && !runStartCleared;
      const bonusTags: string[] = [];
      if (firstClear) bonusTags.push(`首通${game.diffCfg.badge}档`);
      if (newBooks > 0) bonusTags.push(`新点亮 ${newBooks} 道图鉴`);
      for (const nw of game.newlyUnlocked) bonusTags.push(`解锁新主菜：${DISH_SHORT_NAMES[nw]}`);
      const bonusEl = $('rc-bonuses');
      if (bonusTags.length) {
        bonusEl.innerHTML = bonusTags.map((t) => `<span class="r-bonus-tag">${t}</span>`).join('');
        bonusEl.classList.remove('hidden');
      } else {
        bonusEl.classList.add('hidden');
      }

      // 结算金币翻倍激励入口（环境自适应文案）& 去改造直达按钮
      const dblMode = platform.rewardMode('double_coins');
      const dblLabel =
        dblMode === 'ad'
          ? '看短片 · 本局金币 ×2'
          : dblMode === 'share'
            ? '分享好友 · 本局金币 ×2'
            : '回头客加赏 · 本局金币 ×2';
      $('btn-double-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} ${dblLabel}`;
      $('btn-double-coins').classList.toggle('hidden', game.coins <= 0 || game.doubleClaimed);
      $('btn-upgrade-receipt').classList.toggle('hidden', !hasAffordableUpgrade());

      const allBook = save.book.every(Boolean);
      $('rc-foot').textContent = allBook ? '全图鉴认证金印 · 感谢光临' : '感谢光临 · 欢迎明天继续来吃';
      receiptOverlay.classList.remove('hidden');
      setTimeout(() => sound.play('stamp'), 220);
    }
  }

  function drawRoundedRect(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawScene(now: number) {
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

    // 不透明底色直接铺满整屏，省去每帧 clearRect + 再次 fillRect 的双重全屏写入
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

    // 当前视口世界坐标边界：所有场景实体先剔除屏外对象，后期高密度战斗可省下大量不可见绘制
    const visL = camX - VIEW_W / 2;
    const visR = camX + VIEW_W / 2;
    const visT = camY - viewH / 2;
    const visB = camY + viewH / 2;

    // 0. 真正的中国文旅古街四合院广场大地图（2560x1620，只采样当前镜头可见源区域）
    if (plazaMap.complete && plazaMap.naturalWidth > 0) {
      const bx0 = Math.max(-mapHalfW, visL - 80);
      const bx1 = Math.min(mapHalfW, visR + 80);
      const by0 = Math.max(-mapHalfH, visT - 80);
      const by1 = Math.min(mapHalfH, visB + 80);
      const iw = plazaMap.naturalWidth;
      const ih = plazaMap.naturalHeight;
      const sw = ((bx1 - bx0) / (mapHalfW * 2)) * iw;
      const sh = ((by1 - by0) / (mapHalfH * 2)) * ih;
      ctx.drawImage(
        plazaMap,
        ((bx0 + mapHalfW) / (mapHalfW * 2)) * iw,
        ((by0 + mapHalfH) / (mapHalfH * 2)) * ih,
        sw,
        sh,
        bx0,
        by0,
        bx1 - bx0,
        by1 - by0
      );
      // 《黎明前20分钟》光影聚焦法则：背景微压暗 + 以摊车为中心的暖黄摊灯光晕（预渲染贴图，零每帧渐变）
      ctx.fillStyle = 'rgba(14, 10, 22, 0.24)';
      ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      ctx.drawImage(warmGlowTex, game.player.x - 190, game.player.y - 190, 380, 380);
    }

    // 0.2 首站城市文旅打卡匾额：杭州 · 南宋御街（置于广场正上方中轴，桌面与手机开局第一眼完整可见）
    const plaqueX = 0;
    const plaqueY = -350;
    if (plaqueX + 110 > visL && plaqueX - 110 < visR && plaqueY + 60 > visT && plaqueY - 60 < visB) {
      ctx.save();
      ctx.translate(plaqueX, plaqueY);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 38, 92, 14, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#4a2c1b';
      ctx.fillRect(-76, -6, 9, 44);
      ctx.fillRect(67, -6, 9, 44);
      if (!plaqueGrad) {
        plaqueGrad = ctx.createLinearGradient(0, -40, 0, 10);
        plaqueGrad.addColorStop(0, '#7a3320');
        plaqueGrad.addColorStop(1, '#4a1c12');
      }
      ctx.fillStyle = plaqueGrad;
      ctx.strokeStyle = '#ffcf6a';
      ctx.lineWidth = 2.5;
      drawRoundedRect(-92, -40, 184, 48, 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 207, 106, 0.45)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(-86, -34, 172, 36, 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(42, 16, 8, 0.7)';
      ctx.textAlign = 'center';
      ctx.font = '900 21px "Songti SC", "STSong", "KaiTi", "PingFang SC", serif';
      ctx.fillText('南宋御街', 0, -5);
      ctx.fillStyle = '#ffe7ad';
      ctx.fillText('南宋御街', 0, -7);
      ctx.restore();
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
      if (lx - sz > visR + 40 || lx + sz < visL - 40 || ly - sz > visB + 40 || ly + sz < visT - 40) continue;
      const im = propSprites[idx];
      if (!im || !im.complete || !im.naturalWidth) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + sz * 0.36, sz * 0.34, sz * 0.13, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(im, lx - sz / 2, ly - sz / 2, sz, sz);
    }

    // 1. 锅气增益光阵（纯视觉语言：柔和翡翠绿地面光环 + 缓慢旋转内环 + 上浮柔光粒子与轻盈向上弧线，绝不贴文字、绝不像红圈炸弹）
    for (const v of game.vents) {
      if (v.x < visL - 120 || v.x > visR + 120 || v.y < visT - 120 || v.y > visB + 120) continue;
      const standing = (v.x - game.player.x) ** 2 + (v.y - game.player.y) ** 2 <= 78 ** 2;
      const pulse = 1 + Math.sin(now * 0.005) * 0.035;
      ctx.save();
      ctx.translate(v.x, v.y);
      // 外层柔和翠绿/暖金光晕
      ctx.fillStyle = standing ? 'rgba(134, 239, 172, 0.24)' : 'rgba(52, 211, 153, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, 78 * pulse, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = standing ? 'rgba(255, 224, 102, 0.92)' : 'rgba(74, 222, 128, 0.78)';
      ctx.lineWidth = standing ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 76, 0, TAU);
      ctx.stroke();
      // 内圈缓慢旋转细光环
      ctx.save();
      ctx.rotate(now * 0.001);
      ctx.strokeStyle = standing ? 'rgba(255, 224, 102, 0.7)' : 'rgba(134, 239, 172, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, TAU);
      ctx.stroke();
      ctx.restore();
      // 柔和上升的增益光点与轻盈向上气浪微纹（无文字，纯靠上升感与翠绿色传达“有益增益”）
      for (let aIdx = 0; aIdx < 5; aIdx++) {
        const phase = (now * 0.0009 + aIdx * 0.2) % 1;
        const angle = aIdx * 1.26;
        const px = Math.cos(angle) * (18 + (aIdx % 2) * 20);
        const py = 24 - phase * 56;
        const alpha = Math.sin(phase * Math.PI) * (standing ? 0.9 : 0.65);
        ctx.fillStyle = standing ? `rgba(255, 236, 153, ${alpha.toFixed(2)})` : `rgba(167, 243, 208, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.8 + (aIdx % 2), 0, TAU);
        ctx.fill();
      }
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
      if (hz.x < visL - 140 || hz.x > visR + 140 || hz.y < visT - 140 || hz.y > visB + 140) continue;
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.globalAlpha = Math.min(0.85, hz.life * 0.5);
      if (hz.kind === 'tofu') {
        ctx.drawImage(tofuGlowTex, -hz.r, -hz.r, hz.r * 2, hz.r * 2);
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

    // 1.8 Boss 二阶段追踪强光聚光灯（预渲染聚光贴图 + 单次描边）
    for (const sp of game.spotlights) {
      if (sp.x < visL - 100 || sp.x > visR + 100 || sp.y < visT - 100 || sp.y > visB + 100) continue;
      ctx.drawImage(spotlightTex, sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, TAU);
      ctx.stroke();
    }

    // 2. 牛油火锅（抛物线飞锅 + 落点预警 + 多层沸腾红油池）与臭豆腐香气波（kind === 6）与颠勺气浪（kind === 8）
    for (const q of game.shots.items) {
      if (q.x < visL - 200 || q.x > visR + 200 || q.y < visT - 200 || q.y > visB + 200) continue;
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
        ctx.drawImage(isEvo ? hotpotPoolEvoTex : hotpotPoolTex, -q.r, -q.r, q.r * 2, q.r * 2);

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
        // 臭豆腐螺蛳粉：双层柔光香气冲击波 + 旋转香气飘带（与 0.38s 物理波圈判定像素级同步）
        const isEvo = game.weapons[6] === 6;
        const progress = Math.min(1, q.age / 0.38);
        const curR = q.r * (0.25 + 0.75 * progress);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.globalAlpha = Math.max(0, 1 - progress * 0.88);
        ctx.drawImage(isEvo ? aromaWaveEvoTex : aromaWaveTex, -curR, -curR, curR * 2, curR * 2);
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

    // 3. 掉落物（经验球/金币使用预渲染贴图 + 纯色双层拖尾；全程零渐变对象、零 save/restore，支持视口剔除）
    ctx.lineCap = 'round';
    for (const q of game.loot.items) {
      if (q.x < visL - 70 || q.x > visR + 70 || q.y < visT - 70 || q.y > visB + 70) continue;
      const pulling = q.wait === 1 && q.pullDelay <= 0 && (q.kind === 0 || q.kind === 1);
      if (pulling) {
        const dx = q.x - game.player.x;
        const dy = q.y - game.player.y;
        const len = Math.hypot(dx, dy) || 1;
        const tail = Math.min(34, 14 + len * 0.08);
        const tx = q.x + (dx / len) * tail;
        const ty = q.y + (dy / len) * tail;
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(tx, ty);
        if (q.kind === 0) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
          ctx.lineWidth = 3.2;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255, 180, 48, 0.28)';
          ctx.lineWidth = 9;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
      }
      const bob = pulling ? 0 : Math.sin(now * 0.008 + q.id) * 3;
      if (q.kind === 0) {
        ctx.drawImage(xpOrbTex, q.x - 20, q.y + bob - 20, 40, 40);
        continue;
      }
      if (q.kind === 1) {
        ctx.drawImage(coinOrbTex, q.x - 20, q.y + bob - 20, 40, 40);
        continue;
      }
      ctx.save();
      ctx.translate(q.x, q.y + bob);
      if (q.kind === 2) {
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
        // 回复耐心冰镇酸梅汤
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
    ctx.lineCap = 'butt';

    // 4. 食客渲染（含预警线、拍客闪光扇区、Q弹动画、饱腹进度条、吃饱开心离场；屏外蓄力冲锋怪放宽边距防预警红线丢失）
    for (const e of game.guests.items) {
      const isTelegraph = (e.kind === 4 || e.kind === 7) && e.wait > 0 && e.leave <= 0;
      const padX = isTelegraph ? 460 : 140;
      const padT = isTelegraph ? 460 : 170;
      const padB = isTelegraph ? 460 : 120;
      if (e.x < visL - padX || e.x > visR + padX || e.y < visT - padT || e.y > visB + padB) continue;
      // 4.0 已喂饱食客：不倒地、不凭空消失，而是暖光爱心环绕、蹦蹦跳跳走向场外并淡出
      if (e.leave > 0) {
        const total = e.kind === 7 ? 1.6 : e.kind === 5 ? 1.05 : 0.95;
        const elapsed = total - Math.max(0, e.leave);
        const hop = Math.abs(Math.sin(e.age * 14 + e.id)) * (e.kind === 7 ? 4 : 9);
        const alpha = Math.min(1, e.leave / 0.3);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.globalAlpha = alpha;
        // 暖金满足光晕（复用预渲染暖光贴图，避免每位离场食客每帧创建径向渐变）
        if (e.kind >= 5 || e.id % 3 === 0) {
          ctx.globalAlpha = alpha * (e.kind === 7 ? 1 : 0.85);
          ctx.drawImage(warmGlowTex, -e.r * 2.05, -hop - e.r * 2.05, e.r * 4.1, e.r * 4.1);
          ctx.globalAlpha = alpha;
        }
        // 地面影子
        ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, e.r * 0.84, e.r * 0.82, e.r * 0.32, 0, 0, TAU);
        ctx.fill();
        // 吃饱开心提亮贴图 + 轻快摇摆蹦跳
        ctx.save();
        ctx.translate(0, -hop);
        ctx.rotate(Math.sin(e.age * 12 + e.id) * 0.08);
        const pack = guestPacks[e.kind];
        const sp = guestSprites[e.kind];
        if (sp && sp.complete && sp.naturalWidth > 0) {
          const size = e.r * 2.55;
          if (Math.cos(e.angle) < 0) ctx.scale(-1, 1);
          ctx.drawImage(pack?.fed ?? sp, -size / 2, -size / 2, size, size);
        } else {
          ctx.fillStyle = '#fde68a';
          ctx.strokeStyle = '#241218';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 0.88, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        // 爱心泡泡：随蹦跳持续上飘
        for (let h = 0; h < 2; h++) {
          const hp = (e.age * 1.25 + h * 0.5 + (e.id % 7) * 0.11) % 1;
          const hx = (h === 0 ? -1 : 1) * (e.r * 0.62 + hp * 14);
          const hy = -e.r * 0.82 - hop - hp * 30;
          const hs = 6.2 + (1 - hp) * 3.6;
          ctx.globalAlpha = alpha * (1 - hp) * 0.96;
          ctx.fillStyle = h === 0 ? '#ff8ab4' : '#ffd65a';
          ctx.beginPath();
          ctx.moveTo(hx, hy + hs * 0.55);
          ctx.bezierCurveTo(hx - hs, hy - hs * 0.15, hx - hs * 0.65, hy - hs, hx, hy - hs * 0.35);
          ctx.bezierCurveTo(hx + hs * 0.65, hy - hs, hx + hs, hy - hs * 0.15, hx, hy + hs * 0.55);
          ctx.fill();
        }
        // 满足气泡：「嗝~ 吃饱啦」/ 精英与 Boss 专属好评横幅
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        let bubble: string | null = null;
        if (e.kind === 7) bubble = '彻底喂服 · 五星好评！';
        else if (e.kind === 5) bubble = '大胃王吃饱啦！';
        else if (e.kind === 9) bubble = '探子：真香！';
        else if (e.kind === 6) bubble = '喵~ 吃饱了';
        else if (e.leave > total - 0.52 && e.id % 2 === 0) bubble = '嗝~ 吃饱啦';
        if (bubble) {
          ctx.font = e.kind >= 5 ? 'bold 12px "PingFang SC", sans-serif' : 'bold 10.5px "PingFang SC", sans-serif';
          const tw = ctx.measureText(bubble).width + 14;
          const bubbleY = -e.r * 1.2 - hop - 14 - Math.min(16, elapsed * 26);
          const floatFade = e.kind >= 5 ? 1 : Math.max(0, Math.min(1, (e.leave - (total - 0.52)) / 0.16));
          ctx.globalAlpha = alpha * floatFade;
          ctx.fillStyle = e.kind === 7 ? 'rgba(255, 224, 102, 0.96)' : 'rgba(255, 250, 240, 0.94)';
          ctx.strokeStyle = '#2d1814';
          ctx.lineWidth = 2;
          drawRoundedRect(-tw / 2, bubbleY, tw, 19, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2d1814';
          ctx.fillText(bubble, 0, bubbleY + 13.5);
        }
        ctx.restore();
        continue;
      }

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

      // 2 帧交替迈步步态（每 0.16s 切换左右迈步倾角与起落）+ 弹性受击挤压形变（Squash & Stretch）
      const isStaticProp = e.kind === 8;
      const stepFrame = isStaticProp ? 0 : Math.floor((e.age * 6.2 + e.id * 0.7) % 2);
      const strideTilt = isStaticProp ? 0 : (stepFrame === 0 ? -0.075 : 0.075) * (e.fire > 0 ? 1.55 : 1);
      const strideLift = isStaticProp ? 0 : stepFrame === 0 ? 2.4 : 0;
      const sqWave = e.squish > 0 ? Math.sin((e.squish / 0.16) * Math.PI) : 0;
      const hitJitterX = e.flash > 0 ? (Math.sin(now * 0.28 + e.id * 3) > 0 ? 3 : -3) : 0;
      const kbTilt = Math.abs(e.kbx) + Math.abs(e.kby) > 70 ? Math.max(-0.26, Math.min(0.26, e.kbx * 0.00085)) : 0;
      const scaleX = 1 + (stepFrame === 0 ? -0.035 : 0.035) + sqWave * 0.3;
      const scaleY = 1 + (stepFrame === 0 ? 0.04 : -0.03) - sqWave * 0.24;
      ctx.save();
      ctx.translate(e.x + hitJitterX, e.y);

      // 底部阴影随 2 帧步态呼吸微缩（不随角色倾角旋转）
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      const shadowScale = 1 - strideLift * 0.035;
      ctx.ellipse(0, e.r * 0.84, e.r * 0.85 * shadowScale, e.r * 0.34 * shadowScale, 0, 0, TAU);
      ctx.fill();

      ctx.translate(0, -strideLift);
      if (strideTilt + kbTilt !== 0) ctx.rotate(strideTilt + kbTilt);
      ctx.scale(scaleX, scaleY);

      const pack = guestPacks[e.kind];
      const sp = guestSprites[e.kind];
      if (sp && sp.complete && sp.naturalWidth > 0) {
        const size = e.r * 2.55;
        const imgSrc: CanvasImageSource =
          e.flash > 0
            ? (pack?.flash ?? sp)
            : e.fire > 0
              ? (pack?.fire ?? sp)
              : e.slow > 0
                ? (pack?.slow ?? sp)
                : sp;
        ctx.save();
        if (game.player.x < e.x) ctx.scale(-1, 1);
        ctx.drawImage(imgSrc, -size / 2, -size / 2, size, size);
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

      // 单层经典扣减进度条（由满到空，一眼符合直觉，绝不再因反向涨条/换色误以为出现第二层血条）
      const mhp = Math.max(1, e.maxHp || e.hp);
      if (e.hp < mhp || e.kind === 5 || e.kind === 7 || e.kind === 9) {
        const bw = e.r * 1.85;
        const bx = e.x - bw / 2;
        const by = e.y - e.r - 14;
        const hpRatio = Math.max(0, Math.min(1, e.hp / mhp));
        ctx.fillStyle = 'rgba(20, 12, 18, 0.78)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        if (hpRatio > 0.01) {
          ctx.fillStyle = e.kind === 9 ? '#ffd65a' : e.kind === 6 ? '#fb923c' : '#ff6b5b';
          ctx.fillRect(bx, by, bw * hpRatio, 5);
        }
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

    // 5.5 远程敌方弹幕（拍客金白闪光弹 & Boss/精英红色差评弹；屏外剔除）
    for (const b of game.enemyBullets) {
      if (b.x < visL - 40 || b.x > visR + 40 || b.y < visT - 40 || b.y > visB + 40) continue;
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
    if (game.canPerfectDash) {
      const pPulse = 0.5 + 0.5 * Math.sin(now * 0.02);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${(0.58 + pPulse * 0.36).toFixed(2)})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.rotate(now * 0.004);
      ctx.beginPath();
      ctx.arc(0, 0, 64 + pPulse * 6, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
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
    // 摊车底盘双轮（随实际移动速度实时旋转辐条，彻底告别静态贴图滑行感）
    const moveMag = Math.hypot(game.moveVx, game.moveVy);
    const roadBump = moveMag > 0.05 ? Math.sin(wheelAngle * 2.2) * 1.8 : 0;
    for (const wx of [-24, 24]) {
      ctx.save();
      ctx.translate(wx, 29);
      ctx.rotate(wheelAngle);
      ctx.fillStyle = '#2d1c16';
      ctx.strokeStyle = '#d49a52';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5d292';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.stroke();
      ctx.restore();
    }
    const wob = Math.sin(now * 0.012) * 0.03 + game.moveVx * 0.14;
    ctx.translate(0, roadBump);
    ctx.rotate(wob);
    if (cartSprite.complete && cartSprite.naturalWidth > 0) {
      const cartImg: CanvasImageSource = game.hurt > 0.12 ? (cartPack.flash ?? cartSprite) : cartSprite;
      ctx.drawImage(cartImg, -58, -58, 116, 116);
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

    // 8. 飞行投射物、高压茶柱与召唤糖画（手绘贴图 + 火焰/流光拖尾；视口外剔除 + 本地渐变缓存）
    for (const q of game.shots.items) {
      if (q.kind === 2 || q.kind === 6 || q.kind === 8) continue;
      const pad = q.kind === 5 ? q.r + 60 : 130;
      if (q.x < visL - pad || q.x > visR + pad || q.y < visT - pad || q.y > visB + pad) continue;
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.angle);
      if (q.kind === 0) {
        // 炭火烤串签：火焰流光尾焰 + 焦香肉串
        const isEvo = game.weapons[0] === 6;
        if (!shotGrad.noodle) {
          const g = ctx.createLinearGradient(-34, 0, 14, 0);
          g.addColorStop(0, 'rgba(255, 120, 32, 0)');
          g.addColorStop(0.6, 'rgba(255, 112, 42, 0.55)');
          g.addColorStop(1, 'rgba(255, 244, 200, 0.9)');
          shotGrad.noodle = g;
        }
        if (!shotGrad.noodleEvo) {
          const g = ctx.createLinearGradient(-34, 0, 14, 0);
          g.addColorStop(0, 'rgba(255, 120, 32, 0)');
          g.addColorStop(0.6, 'rgba(255, 214, 90, 0.65)');
          g.addColorStop(1, 'rgba(255, 244, 200, 0.9)');
          shotGrad.noodleEvo = g;
        }
        ctx.fillStyle = isEvo ? shotGrad.noodleEvo : shotGrad.noodle;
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
        if (!shotGrad.satay) {
          const g = ctx.createLinearGradient(-32, 0, 0, 0);
          g.addColorStop(0, 'rgba(255, 204, 86, 0)');
          g.addColorStop(1, 'rgba(255, 204, 86, 0.55)');
          shotGrad.satay = g;
        }
        ctx.fillStyle = shotGrad.satay;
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
        if (!shotGrad.tea) {
          const g = ctx.createLinearGradient(0, -16, 0, 16);
          g.addColorStop(0, 'rgba(255, 196, 62, 0)');
          g.addColorStop(0.3, 'rgba(245, 158, 11, 0.68)');
          g.addColorStop(0.5, 'rgba(255, 253, 232, 0.96)');
          g.addColorStop(0.7, 'rgba(245, 158, 11, 0.68)');
          g.addColorStop(1, 'rgba(255, 196, 62, 0)');
          shotGrad.tea = g;
        }
        if (!shotGrad.teaEvo) {
          const g = ctx.createLinearGradient(0, -26, 0, 26);
          g.addColorStop(0, 'rgba(255, 196, 62, 0)');
          g.addColorStop(0.3, 'rgba(255, 196, 62, 0.78)');
          g.addColorStop(0.5, 'rgba(255, 253, 232, 0.96)');
          g.addColorStop(0.7, 'rgba(255, 196, 62, 0.78)');
          g.addColorStop(1, 'rgba(255, 196, 62, 0)');
          shotGrad.teaEvo = g;
        }
        ctx.fillStyle = isEvo ? shotGrad.teaEvo : shotGrad.tea;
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

    // 8.5 打击火花、满足爱心与锅气烟雾粒子（带视口剔除，零 save/restore 绘制）
    fx.draw(ctx, visL - 140, visT - 140, visR + 140, visB + 140);

    // 9. 弹跳投喂数字与满足飘字（视口外剔除）
    ctx.textAlign = 'center';
    for (const t of game.texts.items) {
      if (t.x < visL - 100 || t.x > visR + 100 || t.y < visT - 90 || t.y > visB + 90) continue;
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

    // 10. 屏外关键目标方向指示箭头 + 边缘柔暗角聚焦与爆发/进化光幕（去掉与顶栏穿帮的头顶灯笼串）
    drawOffscreenArrows(now, camX, camY);
    if (!vigGrad) {
      vigGrad = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.62, cx, cy, Math.max(cx, cy) * 1.15);
      vigGrad.addColorStop(0, 'rgba(14, 9, 8, 0)');
      vigGrad.addColorStop(1, 'rgba(14, 9, 8, 0.34)');
    }
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, VIEW_W, viewH);
    if (game.hp / Math.max(1, game.max) < 0.28) {
      const lowPulse = 0.14 + 0.1 * Math.sin(now * 0.01);
      ctx.strokeStyle = `rgba(232, 68, 52, ${lowPulse.toFixed(2)})`;
      ctx.lineWidth = 24;
      ctx.strokeRect(0, 0, VIEW_W, viewH);
    }
    if (game.evoFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 110, ${(game.evoFlash * 0.7).toFixed(2)})`;
      ctx.fillRect(0, 0, VIEW_W, viewH);
    }
    if (game.fever > 0) {
      const pulse = Math.max(0, Math.min(1, 0.28 + Math.sin(now * 0.012) * 0.08));
      if (!feverGrad) {
        feverGrad = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.55, cx, cy, Math.max(cx, cy) * 1.1);
        feverGrad.addColorStop(0, 'rgba(255, 136, 40, 0)');
        feverGrad.addColorStop(1, 'rgba(255, 118, 36, 1)');
      }
      ctx.globalAlpha = pulse;
      ctx.fillStyle = feverGrad;
      ctx.fillRect(0, 0, VIEW_W, viewH);
      ctx.globalAlpha = 1;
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

  /** 屏外关键目标方向箭头（大圆桌 / 橘座 / 美食探子 / 吸金磁铁 / 大胃王礼盒 / 精英与博主）：不靠长文字，余光即知往哪边走 */
  function drawOffscreenArrows(now: number, camX: number, camY: number) {
    if (!game) return;
    const markers: { x: number; y: number; color: string; tag: string }[] = [];
    if (game.banquet) {
      markers.push({ x: game.banquet.x, y: game.banquet.y, color: '#ffd65a', tag: '桌' });
    }
    for (const e of game.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue;
      if (e.kind === 6) markers.push({ x: e.x, y: e.y, color: '#fb923c', tag: '猫' });
      else if (e.kind === 9) markers.push({ x: e.x, y: e.y, color: '#ffe066', tag: '探' });
      else if (e.kind === 5) markers.push({ x: e.x, y: e.y, color: '#ff8a3d', tag: '胃' });
      else if (e.kind === 7) markers.push({ x: e.x, y: e.y, color: '#ef4444', tag: '博' });
    }
    for (const l of game.loot.items) {
      if (l.life <= 0) continue;
      if (l.kind === 2) markers.push({ x: l.x, y: l.y, color: '#ffd65a', tag: '礼' });
      else if (l.kind === 3) markers.push({ x: l.x, y: l.y, color: '#f87171', tag: '磁' });
    }
    if (!markers.length) return;

    const minX = 44;
    const maxX = VIEW_W - 44;
    const minY = 178;
    const maxY = viewH - 96;
    const cx = VIEW_W / 2;
    const cy = viewH / 2;
    const pulse = 1 + Math.sin(now * 0.008) * 0.08;

    for (const m of markers) {
      const sx = m.x - camX + cx;
      const sy = m.y - camY + cy;
      if (sx >= 24 && sx <= VIEW_W - 24 && sy >= 132 && sy <= viewH - 44) continue;
      const ang = Math.atan2(sy - cy, sx - cx);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const tx = dx > 0.001 ? (maxX - cx) / dx : dx < -0.001 ? (minX - cx) / dx : Infinity;
      const ty = dy > 0.001 ? (maxY - cy) / dy : dy < -0.001 ? (minY - cy) / dy : Infinity;
      const t = Math.min(tx, ty);
      const px = Math.max(minX, Math.min(maxX, cx + dx * t));
      const py = Math.max(minY, Math.min(maxY, cy + dy * t));

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(pulse, pulse);
      // 指向箭头
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = m.color;
      ctx.strokeStyle = '#1c120d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(13, -9);
      ctx.lineTo(13, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // 圆形底牌 + 单字徽章
      ctx.fillStyle = 'rgba(26, 17, 13, 0.92)';
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff7e6';
      ctx.font = '900 13px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.tag, 0, 1);
      ctx.restore();
    }
    ctx.textBaseline = 'alphabetic';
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
      ctx.save();
      ctx.translate(lx + sway, ly + 16);
      if (!lanternGlowGrad) {
        lanternGlowGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
        lanternGlowGrad.addColorStop(0, 'rgba(255, 140, 66, 0.32)');
        lanternGlowGrad.addColorStop(1, 'rgba(255, 140, 66, 0)');
      }
      ctx.fillStyle = lanternGlowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.strokeStyle = '#ffd65a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -2, 11, 14, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  let last = performance.now();
  let hudAccum = 0;

  function loop(now: number) {
    const rawDt = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, rawDt);

    const playing = !!(game && !paused && !game.result && !game.choices.length && !game.pendingRevive);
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
      const moveSpd = Math.hypot(game.moveVx, game.moveVy);
      if (moveSpd > 0.05) {
        wheelAngle += dt * (game.moveVx >= 0 ? 1 : -1) * (8 + moveSpd * 7);
        dustAccum += dt;
        if (dustAccum >= 0.11) {
          dustAccum = 0;
          fx.emitWheelDust(game.player.x, game.player.y, game.moveVx * 110, game.moveVy * 110);
        }
      }
      if (steamAccum >= 0.14) {
        steamAccum = 0;
        fx.emitSteam(game.player.x, game.player.y);
        if (Math.random() < (game.fever > 0 ? 0.85 : 0.38)) fx.emitEmber(game.player.x, game.player.y);
        if (game.comboTier === 3) fx.emitFlame(game.player.x, game.player.y + 18);
        for (const e of game.guests.items) {
          if (e.fire > 0) fx.emitFlame(e.x, e.y);
        }
      }
    }
    if (victoryPhase === 'playing' && game) {
      victoryTimer -= dt;
      victoryFxAccum += dt;
      game.camZoomPulse = Math.max(0.02, game.camZoomPulse - dt * 0.05);
      // 慢镜头烟花连放与五星好评祝福飘字
      if (victoryFxAccum >= 0.22) {
        victoryFxAccum = 0;
        const ox = (Math.random() - 0.5) * 360;
        const oy = -60 + (Math.random() - 0.5) * 260;
        fx.emitFirework(game.player.x + ox, game.player.y + oy);
        sound.play('firework');
        const cheers = [`${CURRENT_CITY.city}不是美食荒漠！`, '老板封神！', '毒舌博主当场真香！', '全街追着锅气跑！', '直播间炸了！'];
        game.popup(
          { x: game.player.x + ox * 0.8, y: game.player.y + oy * 0.6 },
          cheers[victoryPopIdx++ % cheers.length],
          victoryPopIdx % 2 === 0 ? '#ffe066' : '#ff8ab4',
          -3,
          true
        );
      }
      for (const t of game.texts.items) {
        t.life -= dt * 0.45;
        t.y -= dt * 36;
      }
      game.texts.sweep();
      fx.update(dt * 0.55);
      if (victoryTimer <= 0) {
        victoryPhase = 'done';
        victoryOverlay.classList.add('hidden');
        updateHud();
      }
    } else if (playing) {
      // 暂停 / 三选一 / 结算时不推进粒子，省掉被遮罩盖住时的无效更新
      fx.update(dt);
    }
    // 自适应清晰度：战斗中出现持续慢帧时将渲染分辨率降到 65%，恢复流畅后再缓慢升回，防止个别高密度局掉到 PPT
    if (playing) {
      const frameMs = Math.min(rawDt * 1000, 120);
      perfEma = perfEma * 0.9 + frameMs * 0.1;
      qualityCooldown = Math.max(0, qualityCooldown - dt);
      if (perfEma > 23) {
        slowAccum += dt;
        fastAccum = 0;
      } else if (perfEma < 16) {
        fastAccum += dt;
        slowAccum = 0;
      } else {
        slowAccum = 0;
        fastAccum = 0;
      }
      if (qualityCooldown <= 0) {
        if (slowAccum >= 1.2 && renderQuality > 0.65) {
          renderQuality = Math.max(0.65, Math.round((renderQuality - 0.15) * 100) / 100);
          slowAccum = 0;
          fastAccum = 0;
          qualityCooldown = 3;
          perfEma = 16.7;
          resize();
        } else if (fastAccum >= 6 && renderQuality < 1) {
          renderQuality = Math.min(1, Math.round((renderQuality + 0.1) * 100) / 100);
          slowAccum = 0;
          fastAccum = 0;
          qualityCooldown = 5;
          resize();
        }
      }
    } else {
      perfEma = 16.7;
      slowAccum = 0;
      fastAccum = 0;
    }
    bgm.tick(dt, sound.ctx, playing, sound.muted, !!(game && game.fever > 0), sound.getSample('bgm'));

    // 仅战斗与关底烟花演出逐帧重绘；暂停、三选一、弹窗、结算与首页时把画布刷新降到 10fps / 跳过
    const menuCover = !menuOverlay.classList.contains('hidden');
    const activeScene = playing || victoryPhase === 'playing';
    if (!menuCover) {
      if (activeScene) {
        idleSceneAccum = 0;
        drawScene(now);
      } else {
        idleSceneAccum += dt;
        if (idleSceneAccum >= 0.1) {
          idleSceneAccum = 0;
          drawScene(now);
        }
      }
    }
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
