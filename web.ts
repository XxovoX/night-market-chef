import {
  BOSS_DANMAKU,
  BOSS_SPAWN_TIME,
  CURRENT_CITY,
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
  restore,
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
  if (idx === 0) return `投喂量 +${lv * 5}%`;
  if (idx === 1) return `移动速度 +${lv * 3}%`;
  if (idx === 2) return `拾取范围 +${lv * 12}%`;
  if (idx === 3) return `耐心上限 +${lv * 15}`;
  if (idx === 4) {
    const rr = (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0);
    return rr > 0 ? `经验 +${lv * 8}% · 刷新 +${rr}` : `经验 +${lv * 8}%`;
  }
  return `爆单所需锅气 -${lv * 3}`;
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
  '范围 +12%\n满级：减速增伤15%',
  '投喂量 +12%\n满级：快饱一口喂满',
  '暴击+8% · 弹速+10%\n满级：暴击弹丸',
  '穿透+1 · 移速+5%\n满级：颠勺冷却-20%',
  '暴伤+15% · Boss+15%\n满级：Boss暴伤+30%',
  '锅气+20% · 击退+\n满级：撞击追伤40',
  '拾取 +18% · 升级回耐心\n满级：拾取加速',
];

const CHOICE_META = (game: Game, id: number) => {
  if (id < WEAPON_COUNT) {
    const lv = game.weapons[id];
    const next = lv + 1;
    let desc = '';
    if (lv === 0) {
      desc = DISH_ROLES[id];
    } else if (id === 0) desc = `齐射 ${lv}→${next} 根\n投喂量 +20%`;
    else if (id === 1) desc = `蒸笼 ${Math.min(5, lv + 1)}→${Math.min(5, next + 1)} 只\n转速提升`;
    else if (id === 2) desc = next === 3 ? '一次落 2 锅\n范围扩大' : next === 5 ? '一次落 3 锅\n投喂量 +22%' : '红油范围扩大\n投喂量 +22%';
    else if (id === 3) desc = next === 4 ? '双丸齐发\n弹射 +1 次' : '弹射 +1 次\n弹速飙升';
    else if (id === 4) desc = `${Math.min(4, lv)}→${Math.min(4, next)} 张齐飞\n面皮加大`;
    else if (id === 5) desc = next === 3 ? '双茶柱齐喷\n射程提升' : next === 5 ? '三茶柱横扫\n投喂量 +22%' : '茶柱加粗\n投喂量 +22%';
    else if (id === 6) desc = '香气圈 +22%\n投喂量 +25%';
    else desc = `糖兽 ${Math.min(4, lv)}→${Math.min(4, next)} 只\n移速提升`;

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
      badge: '招牌进化',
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
    return { icon: UI_ICONS.fire, badge: '爆单', title: '猛火颠勺', desc: '立刻触发\n爆单', tier: 'prism' as const };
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
  const rawDesc = hex?.desc || '';
  const fmtDesc = rawDesc.includes(' · ') ? rawDesc.replace(' · ', '\n') : rawDesc.replace('并回复', '\n并回复');
  return {
    icon: hexIcons[hexIdx] || UI_ICONS.fire,
    badge: tierBadge,
    title: hex?.name || '神秘强化',
    desc: fmtDesc,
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
.toast.menu-toast{top:36%;transform:translateX(-50%) translateY(-8px)}
.toast.menu-toast.show{transform:translateX(-50%) translateY(0)}

/* 局内贴边 HUD（顶部对标《弹壳特攻队 / 吸血鬼幸存者》醒目贯穿式发光经验条） */
.hud{position:absolute;inset:0;pointer-events:none;z-index:10;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:calc(10px + env(safe-area-inset-bottom, 0px))}
.xp-dock{width:100%;padding-top:env(safe-area-inset-top, 0px);background:rgba(8,12,24,.92);border-bottom:1.5px solid rgba(56,189,248,.48);box-shadow:0 4px 16px rgba(14,165,233,.22);flex-shrink:0}
.xp-strip{position:relative;width:100%;height:20px;background:linear-gradient(180deg,#091224,#0e1b33);overflow:hidden}
.xp-fill{position:relative;height:100%;background:linear-gradient(90deg,#0284c7 0%,#38bdf8 55%,#7dd3fc 100%);box-shadow:0 0 14px rgba(56,189,248,.75),inset 0 2px 0 rgba(255,255,255,.38);transition:width .14s linear}
.xp-strip.near .xp-fill{background:linear-gradient(90deg,#0ea5e9 0%,#38bdf8 45%,#fde047 100%);box-shadow:0 0 18px rgba(253,224,71,.75),inset 0 2px 0 rgba(255,255,255,.55)}
.xp-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 10px;pointer-events:none}
.xp-lv{font-size:11.5px;font-weight:900;color:#fff;letter-spacing:.03em;text-shadow:0 1px 3px rgba(0,0,0,.95);background:rgba(12,24,48,.58);border:1px solid rgba(125,211,252,.55);border-radius:999px;padding:0 7px;line-height:15px}
.xp-num{font-size:11px;font-weight:900;color:#f0f9ff;text-shadow:0 1px 3px rgba(0,0,0,.98);letter-spacing:.02em}
.hud-top{display:flex;flex-direction:column;gap:5px;padding:6px 10px 8px;background:linear-gradient(180deg,rgba(12,8,20,.78) 0%,rgba(12,8,20,.42) 68%,rgba(12,8,20,0) 100%)}
.hud-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.hud-left-group{display:flex;align-items:center;gap:5px;min-width:0}
.lv-chip{background:linear-gradient(180deg,#38bdf8,#4f46e5);color:#fff;font-size:11px;font-weight:900;padding:3px 7px;border-radius:7px;box-shadow:0 2px 8px rgba(56,189,248,.35);flex-shrink:0}
.pill{background:rgba(18,12,24,.78);border:1px solid rgba(255,214,90,.28);border-radius:999px;padding:3px 8px;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0}
.pill.boss-time{border-color:#ff5e57;background:rgba(68,14,20,.88);color:#ffd6d6}
.hud-actions{display:flex;gap:7px;flex-shrink:0}
.icon-btn{position:relative;pointer-events:auto;min-width:34px;height:32px;background:rgba(20,14,26,.84);border:1.5px solid rgba(255,255,255,.22);color:var(--text);border-radius:10px;padding:0 9px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .1s,border-color .15s,background .15s}
.icon-btn::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100%;height:100%;min-width:44px;min-height:44px}
.icon-btn:hover{border-color:rgba(255,214,90,.55);background:rgba(36,24,46,.92)}
.icon-btn:active{transform:scale(.94)}
.mini-bars{display:grid;grid-template-columns:1.35fr 1fr;gap:6px}
.bar-wrap{position:relative;height:15px;border-radius:999px;background:rgba(12,8,16,.84);border:1px solid rgba(255,255,255,.16);overflow:hidden}
.bar-fill{height:100%;border-radius:999px;transition:width .12s linear}
.bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.95);letter-spacing:.02em}
.boss-bar{height:17px;background:rgba(42,16,12,.92);border-color:#ffaa4c;box-shadow:0 2px 12px rgba(255,158,67,.35)}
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
.hud-msg-slot{position:relative;height:30px;flex-shrink:0;pointer-events:none}
.notice{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:96%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0;background:linear-gradient(90deg,rgba(255,107,43,.92),rgba(255,176,46,.92));color:#1e0f05;font-weight:900;font-size:12px;padding:4px 12px;border-radius:999px;box-shadow:0 4px 16px rgba(255,120,40,.35)}
.rival-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:94%;margin:0;background:rgba(22,12,26,.84);border:1px solid rgba(255,94,87,.78);border-radius:999px;padding:4px 12px 4px 6px;display:flex;align-items:center;gap:7px;box-shadow:0 4px 14px rgba(0,0,0,.4);white-space:nowrap}
.rival-banner img{width:24px;height:24px;border-radius:50%;background:#3a1929;border:1px solid #ffd65a;object-fit:contain;flex-shrink:0}
.rival-text{font-size:11.5px;line-height:1.25;color:#fff2e2;font-weight:800;overflow:hidden;text-overflow:ellipsis}
.rival-name{color:#ff8787;margin-right:4px}
.danmaku-bar{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.danmaku-item{position:absolute;top:50%;transform:translateY(-50%);white-space:nowrap;font-size:12.5px;font-weight:900;color:#fff7d6;text-shadow:0 1px 4px rgba(0,0,0,.95)}
.hint-foot{align-self:center;font-size:11.5px;font-weight:700;color:#fff4e2;background:rgba(16,10,22,.68);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:5px 12px;margin-bottom:4px;transition:opacity .45s ease,transform .45s ease}
.hint-foot.fade-out{opacity:0;transform:translateY(8px)}
@keyframes glideThumb{0%,100%{transform:translate(-18px,0)}50%{transform:translate(18px,0)}}
@keyframes guidePulse{0%,100%{transform:scale(1);opacity:.72}50%{transform:scale(1.12);opacity:.38}}
.touch-guide{position:absolute;left:50%;bottom:calc(124px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;transition:opacity .35s ease,transform .35s ease;z-index:11}
.touch-guide.fade-out{opacity:0;transform:translateX(-50%) translateY(10px)}
.touch-guide.step-dash .touch-guide-ring{display:none}
.touch-guide.step-dash{left:auto;right:14px;bottom:calc(116px + env(safe-area-inset-bottom, 0px));transform:none;align-items:flex-end}
.touch-guide.step-dash.fade-out{opacity:0;transform:translateY(10px)}
.touch-guide-ring{position:relative;width:72px;height:40px;border-radius:999px;border:1.5px dashed rgba(255,214,90,.72);background:rgba(16,10,24,.45);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px rgba(0,0,0,.35)}
.touch-guide-ring::after{content:"";position:absolute;inset:-6px;border-radius:999px;border:1.5px solid rgba(255,214,90,.35);animation:guidePulse 1.5s ease-in-out infinite}
.touch-guide-dot{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff5c2,#ff8a3d);box-shadow:0 0 12px rgba(255,168,72,.85);animation:glideThumb 1.5s ease-in-out infinite}
.touch-guide-label{font-size:12px;font-weight:900;color:#fff6db;background:rgba(16,10,24,.78);border:1px solid rgba(255,214,90,.42);border-radius:999px;padding:4px 12px;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.9)}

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

/* 首页：极简夜市海报式布局（插画留白呼吸，只展示已解锁内容，控件收进底部单一轻面板） */
.menu-overlay{padding:0!important;justify-content:space-between!important;overflow-y:auto;overflow-x:hidden;background:linear-gradient(180deg,rgba(9,7,14,.82) 0%,rgba(9,7,14,.46) 19%,rgba(9,7,14,0) 42%),linear-gradient(0deg,rgba(9,7,14,.95) 0%,rgba(9,7,14,.74) 27%,rgba(9,7,14,0) 58%),url('./sprites/home_bg.jpg') center/cover no-repeat!important;backdrop-filter:none!important}
.menu-top{width:100%;max-width:460px;padding:calc(12px + var(--wx-top, 0px) + env(safe-area-inset-top, 0px)) calc(16px + var(--wx-right, 0px)) 0 16px;display:flex;flex-direction:column;align-items:center;gap:10px}
.menu-bar{width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px}
.menu-bar-right{display:flex;align-items:center;gap:2px}
.menu-chip{background:rgba(15,10,20,.46);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:6px 12px 6px 9px;font-size:12px;font-weight:800;color:#fff2d8;display:inline-flex;align-items:center;gap:5px;backdrop-filter:blur(6px);white-space:nowrap}
.menu-link{min-height:44px;background:none;border:none;color:rgba(255,240,220,.84);font-size:12.5px;font-weight:800;padding:0 10px;cursor:pointer;letter-spacing:.02em;text-shadow:0 1px 4px rgba(0,0,0,.85);display:inline-flex;align-items:center;transition:color .15s;border-radius:10px}
.menu-link:hover{color:#ffe6a8}
.menu-link:active{opacity:.72}
.menu-icon{width:44px;height:44px;border-radius:50%;background:rgba(15,10,20,.46);border:1px solid rgba(255,255,255,.14);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;backdrop-filter:blur(6px);transition:border-color .15s,background .15s,transform .1s}
.menu-icon:hover{border-color:rgba(255,214,120,.45)}
.menu-icon:active{transform:scale(.94)}
.menu-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:5px;padding-top:4px}
.menu-kicker{font-size:11px;font-weight:800;letter-spacing:.16em;color:rgba(255,220,160,.9);text-shadow:0 1px 6px rgba(0,0,0,.9)}
.brand-title{margin:2px 0 0;font-size:40px;font-weight:900;letter-spacing:.12em;color:#fff8ea;text-shadow:0 2px 0 rgba(110,28,16,.92),0 0 24px rgba(255,140,60,.45),0 6px 24px rgba(0,0,0,.55)}
.menu-hook{margin:2px 0 0;font-size:12.5px;font-weight:700;color:rgba(255,244,224,.92);letter-spacing:.04em;text-shadow:0 1px 6px rgba(0,0,0,.92)}
.menu-dish-note{margin:0;font-size:10.5px;font-weight:700;color:rgba(255,220,170,.6);letter-spacing:.03em;text-shadow:0 1px 4px rgba(0,0,0,.85)}
.menu-dish-note b{color:rgba(255,230,176,.86);font-weight:800}
.menu-dock{width:100%;max-width:460px;padding:0 14px calc(8px + env(safe-area-inset-bottom, 0px));display:flex;flex-direction:column;gap:5px}
.menu-panel{width:100%;border-radius:22px;padding:12px 14px 6px;background:linear-gradient(180deg,rgba(20,13,26,.8),rgba(10,8,15,.9));border:1px solid rgba(255,255,255,.09);box-shadow:0 16px 40px rgba(0,0,0,.42);backdrop-filter:blur(10px);display:flex;flex-direction:column;gap:8px}
.dock-row{display:flex;align-items:center;gap:10px;min-height:36px}
.dock-label{width:26px;flex-shrink:0;font-size:10.5px;font-weight:800;color:rgba(255,235,205,.48);letter-spacing:.12em}
.diff-bar{display:flex;align-items:center;gap:6px;flex:1}
.diff-tab{position:relative;min-height:44px;background:none;border:none;padding:5px 10px 8px;cursor:pointer;color:rgba(255,244,226,.52);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.2;font-family:inherit;border-radius:8px;transition:color .15s,transform .1s}
.diff-tab .diff-label{display:inline-flex;align-items:center;gap:3px;font-size:13px;font-weight:800;letter-spacing:.04em}
.diff-tab i{font-style:normal;font-size:9.5px;font-weight:700;opacity:.62;white-space:nowrap}
.diff-tab.on{color:#fff6de}
.diff-tab.on i{color:#ffd88a;opacity:.9}
.diff-tab.on::after{content:"";position:absolute;left:10px;right:10px;bottom:2px;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffd65a,#ff8a3d)}
.diff-tab:active{transform:scale(.96)}
.starter-bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 4px;flex:1;max-width:320px;margin:0 auto}
.starter-opt{width:100%;min-height:44px;background:none;border:none;padding:2px 0 3px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;font-family:inherit;transition:transform .1s}
.starter-opt:active{transform:scale(.95)}
.starter-ico-wrap{width:46px;height:46px;border-radius:50%;border:1.5px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;transition:border-color .15s,background .15s,box-shadow .15s}
.starter-opt img.starter-ico{width:78%;height:78%;object-fit:contain;opacity:.82;transition:opacity .15s}
.starter-opt:hover .starter-ico-wrap{background:rgba(255,255,255,.1)}
.starter-opt.on .starter-ico-wrap{border-color:#ffd65a;background:radial-gradient(circle at 50% 35%,rgba(255,214,90,.26),rgba(255,138,61,.12));box-shadow:0 0 14px rgba(255,190,68,.32)}
.starter-opt.on img.starter-ico{opacity:1}
.starter-name{font-size:11px;font-weight:800;color:rgba(255,244,226,.5);line-height:1.2;white-space:nowrap;letter-spacing:.02em}
.starter-opt.on .starter-name{color:#fff3d2}
.starter-info{display:flex;align-items:center;justify-content:center;gap:6px 10px;flex-wrap:wrap;min-height:15px;margin-top:-2px;text-align:center}
.starter-info-main{font-size:11.5px;font-weight:700;color:rgba(255,244,226,.86);letter-spacing:.02em}
.starter-info-trait{font-size:10.5px;font-weight:700;color:rgba(255,214,120,.8)}
.starter-info-trait::before{content:"·";margin-right:6px;opacity:.55}
.menu-goal{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;min-height:15px;font-size:10.5px;font-weight:700;line-height:1.4;color:rgba(255,233,195,.5);text-align:center}
.menu-goal::before{content:"";width:4px;height:4px;border-radius:50%;background:rgba(255,214,120,.55);flex-shrink:0}
.btn{width:100%;min-height:44px;border:none;border-radius:15px;padding:13px 16px;font-size:16px;font-weight:900;letter-spacing:.04em;cursor:pointer;transition:transform .1s,filter .15s,border-color .15s,background .15s;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.btn:hover{filter:brightness(1.06)}
.btn:active{transform:scale(.97)}
.btn-primary{background:linear-gradient(180deg,#ffd166,#ff6d2d);color:#260c04;box-shadow:0 5px 0 #9b2c0e,0 12px 24px rgba(255,106,43,.4)}
.btn-start-main{padding:13px 16px;font-size:17px;letter-spacing:.1em;border-radius:15px;background:linear-gradient(180deg,#ffe08a,#ff8a3d 58%,#f2612a);color:#2a1005;box-shadow:0 5px 18px rgba(255,120,40,.32),inset 0 1px 0 rgba(255,255,255,.42)}
.btn-start-main:hover{filter:brightness(1.05)}
.btn-secondary{background:rgba(30,21,42,.9);color:#fff4e2;border:1.5px solid rgba(255,214,130,.32);backdrop-filter:blur(4px)}
.btn-ghost{background:transparent;color:#d6c4dc;border:1px solid rgba(255,255,255,.16);padding:10px 14px;font-size:13.5px}
.btn-danger{background:rgba(120,24,32,.32);color:#fca5a5;border:1.5px solid rgba(248,113,113,.45);padding:10px 12px;font-size:13px}
.btn-danger-solid{background:linear-gradient(180deg,#ef4444,#b91c1c);color:#fff;padding:10px 14px;font-size:13.5px}
.btn-row{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.btn-badge{position:relative}
.dot-new{background:#ff4d4f;color:#fff;font-size:10px;font-weight:900;padding:1.5px 6px;border-radius:999px;border:1px solid rgba(255,243,219,.75);box-shadow:0 2px 6px rgba(255,77,79,.35);line-height:1.3;flex-shrink:0}
.dock-links{display:flex;align-items:center;justify-content:center;margin-top:-2px}
.dock-link{flex:1;min-height:44px;background:none;border:none;padding:0 4px;color:rgba(255,244,226,.74);font-size:12px;font-weight:800;letter-spacing:.03em;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:color .15s,transform .1s;border-radius:10px}
.dock-link:hover{color:#ffe6a8}
.dock-link:active{transform:scale(.97)}
.dock-link-sep{width:1px;height:12px;background:rgba(255,255,255,.14);flex-shrink:0}
.dock-link-count{font-size:10.5px;font-weight:800;color:rgba(255,214,120,.68)}
.upgrade-tag{font-size:10px;font-weight:900;color:#ffd65a;letter-spacing:.02em}
.menu-footer{display:flex;flex-direction:column;align-items:center}
.health-advice{font-size:9px;line-height:1.5;color:rgba(235,220,235,.4);text-align:center;padding:0 4px;letter-spacing:.01em}
.menu-age-link{min-height:44px;padding:0 14px;background:none;border:none;color:rgba(255,240,220,.58);font-size:11px;font-weight:800;letter-spacing:.04em;cursor:pointer;text-decoration:underline;text-underline-offset:3px;transition:color .15s}
.menu-age-link:hover{color:#ffe6a8}
@media (max-width:420px){
  .dot-new{font-size:9.5px;padding:1px 5px}
  .hud-row{gap:4px}
  .pill{padding:3px 7px;font-size:11px}
  .brand-title{font-size:36px}
  .menu-panel{padding:12px 12px 6px}
}

/* 通用弹窗（固定头尾 + 暗色自定义滚动条，永不把关闭按钮挤出视口） */
.modal-box{width:100%;max-width:416px;background:var(--panel);border:2px solid var(--line);border-radius:22px;display:flex;flex-direction:column;max-height:86%;overflow:hidden;box-shadow:0 20px 54px rgba(0,0,0,.65)}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 16px 12px;border-bottom:1px solid rgba(255,255,255,.1);flex-shrink:0;background:rgba(26,18,34,.95)}
.modal-head-left{display:flex;align-items:center;gap:8px;min-width:0}
.modal-head-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
.modal-title{margin:0;font-size:18px;font-weight:900;color:#fff3d6;white-space:nowrap}
.modal-close{position:relative;width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#f3e8ff;font-size:19px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,transform .1s}
.modal-close::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px}
.modal-close:hover{background:rgba(255,255,255,.16);border-color:rgba(255,214,90,.55)}
.modal-close:active{transform:scale(.92)}
.modal-body{position:relative;flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:rgba(255,214,90,.35) transparent}
.modal-body.has-fade{mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 22px),transparent 100%);-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 calc(100% - 22px),transparent 100%);padding-bottom:26px}
.modal-body::-webkit-scrollbar{width:6px}
.modal-body::-webkit-scrollbar-track{background:transparent}
.modal-body::-webkit-scrollbar-thumb{background:rgba(255,214,90,.32);border-radius:999px}
.modal-body::-webkit-scrollbar-thumb:hover{background:rgba(255,214,90,.52)}
.modal-foot{padding:12px 16px 14px;border-top:1px solid rgba(255,255,255,.1);flex-shrink:0;background:rgba(26,18,34,.95);display:flex;flex-direction:column;gap:8px}

/* 金铲铲 / 云顶之弈原味海克斯强化三选一（横向三列竖卡 + 阶位菱形顶冠 + 双层海克斯金属框 + 菱形星芒分割线 + 全局重随） */
@keyframes hexCardIn{from{opacity:0;transform:translateY(22px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes sheenSweep{0%{transform:translateX(-160%) skewX(-24deg)}35%,100%{transform:translateX(280%) skewX(-24deg)}}
@keyframes prismEdge{0%,100%{box-shadow:0 0 0 2px #7dd3fc,0 12px 28px rgba(168,85,247,.52),inset 0 24px 32px -16px rgba(56,189,248,.28)}50%{box-shadow:0 0 0 2px #f472b6,0 12px 32px rgba(255,214,90,.52),inset 0 24px 34px -16px rgba(244,114,182,.32)}}
#level-overlay{padding:12px 8px!important;background:radial-gradient(circle at 50% 42%,rgba(14,26,44,.76),rgba(5,8,15,.88))!important;backdrop-filter:blur(4px)!important}
.hex-wrap{width:100%;max-width:444px;display:flex;flex-direction:column;align-items:center;gap:16px}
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
.choice-list{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:stretch}
.choice-card{position:relative;overflow:hidden;width:100%;min-height:248px;padding:18px 5px 14px;border:none;border-radius:4px;color:#f0e6d2;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;gap:7px;transition:transform .16s ease,filter .18s;animation:hexCardIn .26s cubic-bezier(.22,1,.36,1) both;background:linear-gradient(180deg,#122238 0%,#0a1320 55%,#060b14 100%)}
.choice-card:nth-child(2){animation-delay:.05s}
.choice-card:nth-child(3){animation-delay:.1s}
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
.choice-ico-wrap{position:relative;z-index:2;width:64px;height:64px;display:flex;align-items:center;justify-content:center;margin:4px 0 2px;flex-shrink:0}
.choice-ico-wrap::before{content:"";position:absolute;inset:-4px;border-radius:50%;filter:blur(10px);opacity:.44;pointer-events:none;background:#94a3b8}
.tier-gold .choice-ico-wrap::before{background:#e8b949;opacity:.6}
.tier-prism .choice-ico-wrap::before{background:conic-gradient(#38bdf8,#c084fc,#f472b6,#fde047,#38bdf8);opacity:.82}
.choice-ico{position:relative;width:58px;height:58px;border-radius:50%;border:2px solid #9fb3c8;background:radial-gradient(circle at 50% 35%,rgba(148,163,184,.24),rgba(7,13,22,.96));display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:inset 0 0 0 3px rgba(7,13,22,.9)}
.tier-gold .choice-ico{border-color:#e8b949;background:radial-gradient(circle at 50% 35%,rgba(232,185,73,.3),rgba(18,14,12,.96))}
.tier-prism .choice-ico{border-color:#f0abfc;background:radial-gradient(circle at 50% 35%,rgba(192,132,252,.36),rgba(18,14,34,.96))}
.choice-name{position:relative;z-index:2;font-size:14px;font-weight:900;line-height:1.25;color:#fff7e6;letter-spacing:.01em}
.tier-gold .choice-name{color:#fde8b2}
.tier-prism .choice-name{color:#fff7e6}
/* 经典云顶/金铲铲菱形星芒分割线 */
.card-rule{position:relative;z-index:2;width:76%;height:1px;margin:2px 0;background:linear-gradient(90deg,transparent,rgba(159,179,200,.62),transparent)}
.card-rule::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%) rotate(45deg);background:#cbd5e1;box-shadow:0 0 6px rgba(203,213,225,.8)}
.tier-gold .card-rule{background:linear-gradient(90deg,transparent,rgba(200,155,60,.82),transparent)}
.tier-gold .card-rule::after{background:#f5d88e;box-shadow:0 0 6px rgba(245,216,142,.9)}
.tier-prism .card-rule{background:linear-gradient(90deg,transparent,#7dd3fc,#f472b6,transparent)}
.tier-prism .card-rule::after{background:#fff5d6;box-shadow:0 0 8px #f472b6}
.choice-desc{position:relative;z-index:2;font-size:12.5px;color:#d6e4f4;line-height:1.45;font-weight:700;white-space:pre-line;flex:1;display:flex;align-items:center;justify-content:center}
.tier-gold .choice-desc{color:#f5e5c2}
.tier-prism .choice-desc{color:#f4ebff}
.key-cap{font-size:10px;font-weight:900;min-width:17px;height:17px;padding:0 4px;border-radius:4px;background:rgba(12,18,30,.85);border:1px solid rgba(200,155,60,.45);color:#f0d28a;display:inline-flex;align-items:center;justify-content:center}
.card-key-corner{position:absolute;right:7px;top:7px;z-index:2}
.reroll-bar{display:flex;align-items:center;justify-content:center}
.reroll-btn{position:relative;width:48px;height:48px;padding:0;border-radius:50%;border:2px solid #c89b3c;background:radial-gradient(circle at 35% 30%,#1b2f47,#0b1524);color:#f5d88e;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px rgba(10,18,30,.72),0 6px 18px rgba(0,0,0,.55),inset 0 0 12px rgba(200,155,60,.22);transition:transform .12s,border-color .15s,box-shadow .15s,color .15s}
.reroll-btn:hover{border-color:#ffe082;color:#fff7dc;box-shadow:0 0 0 3px rgba(10,18,30,.72),0 0 18px rgba(255,214,90,.42),inset 0 0 14px rgba(255,214,90,.3)}
.reroll-btn:active{transform:scale(.92)}
.reroll-btn svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.reroll-count{position:absolute;right:-4px;bottom:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:linear-gradient(180deg,#ffe082,#c89b3c);color:#1c0f04;border:1.5px solid #0b1524;font-size:11px;font-weight:900;line-height:17px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.55)}

/* 改造商店 & 图鉴 */
.shop-item,.book-item{background:var(--panel-light);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.shop-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.shop-pips{display:flex;gap:3px;margin-top:1px}
.shop-pip{width:14px;height:4px;border-radius:999px;background:rgba(255,255,255,.14)}
.shop-pip.on{background:linear-gradient(90deg,#ffd65a,#ff8a3d)}
.shop-stat{font-size:11.5px;color:#d4c4dc;line-height:1.3}
.shop-stat strong{color:#ffd65a}
.buy-btn{min-height:44px;border:none;border-radius:12px;padding:0 12px;min-width:98px;font-size:12.5px;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ffd45a,#f59e0b);color:#261202;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;transition:transform .1s,filter .15s}
.buy-btn:active{transform:scale(.95)}
.buy-btn.lack{background:rgba(255,255,255,.08);color:#ffe6a8;border:1.5px solid rgba(255,214,90,.32)}
.buy-btn.lack:hover{background:rgba(255,214,90,.16)}
.buy-btn:disabled{background:#3c3247;color:#a599b2;cursor:default}
.buy-btn.maxed{background:rgba(74,222,128,.16);color:#86efac;border:1px solid rgba(74,222,128,.35)}
.shop-hint{font-size:11.5px;font-weight:800;color:#ffd88a;background:rgba(255,214,90,.09);border:1px solid rgba(255,214,90,.28);border-radius:10px;padding:7px 10px;text-align:center}
.book-unlock{display:flex;flex-direction:column;gap:6px;padding:9px 11px;border-radius:12px;background:rgba(30,22,38,.72);border:1px solid rgba(255,255,255,.12)}
.book-unlock-title{font-size:11.5px;font-weight:900;color:#ffd65a;letter-spacing:.05em}
.book-unlock-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;font-weight:800;color:#fff2dc}
.book-unlock-row strong{color:#ffe6a8}
.book-unlock-row span{color:#c9b8cf;font-weight:700}

.book-banner{font-size:12px;color:#ffe6a8;background:rgba(255,214,90,.1);border:1px solid rgba(255,214,90,.28);border-radius:10px;padding:7px 10px;text-align:center;font-weight:700}
.city-station-tag{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;background:linear-gradient(180deg,#ffd65a,#f59e0b);color:#2a1204;font-size:10.5px;font-weight:900;letter-spacing:.04em}
.city-hashtag{font-size:10.5px;font-weight:800;color:#ffb4a8;background:rgba(239,68,68,.16);border:1px solid rgba(255,140,120,.42);border-radius:999px;padding:1px 7px;white-space:nowrap}
.diff-clear{font-size:9.5px;font-weight:900;background:rgba(74,222,128,.2);color:#86efac;border:1px solid rgba(74,222,128,.45);border-radius:999px;padding:0 5px}
.book-city-card{padding:10px 11px;border-radius:12px;background:linear-gradient(180deg,rgba(46,24,20,.86),rgba(26,16,32,.9));border:1.5px solid rgba(255,196,92,.45);display:flex;flex-direction:column;gap:6px}
.book-city-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:#fff3d6}
.book-city-hook{font-size:12px;font-weight:900;color:#ffe6a8;line-height:1.4}
.book-city-meta{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;font-weight:800}
.book-city-meta span{padding:2px 7px;border-radius:999px;background:rgba(255,214,90,.1);border:1px solid rgba(255,214,90,.28);color:#f5dca0}
.book-city-lore{font-size:11.5px;color:#d6c6d8;line-height:1.5}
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
/* 小票高清长按保存预览层（适配小红书/微信手机端长按存相册 + 桌面快捷下载） */
.receipt-preview-box{width:100%;max-width:360px;max-height:94%;display:flex;flex-direction:column;align-items:center;gap:12px}
.receipt-preview-tip{background:rgba(28,18,36,.92);border:1.5px solid rgba(255,214,90,.6);color:#fff5d6;font-size:13px;font-weight:800;padding:7px 16px;border-radius:999px;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.45)}
.receipt-preview-frame{width:100%;flex:1;min-height:0;overflow-y:auto;display:flex;justify-content:center;padding:4px 0}
.receipt-preview-img{width:100%;max-width:320px;height:auto;border-radius:6px;box-shadow:0 18px 46px rgba(0,0,0,.72);-webkit-touch-callout:default;user-select:auto;display:block}
/* 结算小票内嵌：可折叠菜品输出明细与占比 */
.r-dmg-toggle{width:100%;min-height:44px;margin:6px 0 4px;padding:7px 10px;border-radius:8px;border:1.5px dashed rgba(157,143,128,.85);background:rgba(34,28,24,.06);color:#3a2f27;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;transition:background .15s,border-color .15s}
.r-dmg-toggle:hover{background:rgba(34,28,24,.11)}
.receipt.black-gold .r-dmg-toggle{border-color:rgba(255,214,90,.48);background:rgba(255,214,90,.1);color:#fde8b2}
.r-dmg-arrow{font-size:11px;opacity:.85;transition:transform .2s}
.r-dmg-toggle.open .r-dmg-arrow{transform:rotate(180deg)}
.r-dmg-panel{margin:4px 0 8px;padding:9px 10px;border-radius:8px;background:rgba(34,28,24,.055);border:1px solid rgba(34,28,24,.14);display:flex;flex-direction:column;gap:7px}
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
.victory-overlay{position:absolute;inset:0;z-index:19;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:22%;pointer-events:auto;cursor:pointer;background:radial-gradient(circle at 50% 45%,rgba(255,196,72,.16),rgba(12,8,18,.28) 72%)}
.victory-plaque{padding:13px 24px;border-radius:18px;text-align:center;background:linear-gradient(180deg,rgba(56,22,20,.92),rgba(26,10,16,.94));border:2.5px solid #ffd65a;box-shadow:0 0 36px rgba(255,180,58,.65),0 12px 30px rgba(0,0,0,.55);animation:victoryPop .42s cubic-bezier(.22,1,.36,1) both}
.victory-title{font-size:26px;font-weight:900;letter-spacing:.08em;white-space:nowrap;color:#fff7d6;text-shadow:0 0 18px rgba(255,204,72,.85),0 3px 0 #9a2414}
.victory-sub{margin-top:5px;font-size:13px;font-weight:800;color:#ffe29a;letter-spacing:.06em}
.victory-skip{margin-top:10px;font-size:11px;font-weight:700;color:rgba(255,244,214,.76);background:rgba(16,10,22,.62);padding:3px 10px;border-radius:999px}
@media (max-height:700px){.menu-top{gap:8px;padding-top:calc(8px + var(--wx-top, 0px) + env(safe-area-inset-top, 0px))}.menu-hero{gap:3px;padding-top:0}.brand-title{font-size:32px}.menu-dish-note{display:none}.menu-dock{gap:4px;padding-bottom:calc(4px + env(safe-area-inset-bottom, 0px))}.menu-panel{padding:10px 12px 4px;gap:5px}.dock-row{min-height:32px}.starter-ico-wrap{width:44px;height:44px}.menu-bar{gap:4px}}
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
              <div class="pill" id="hud-stats"><span>喂饱 <span id="hud-fed">0</span></span><span>·</span>${ico(UI_ICONS.coin, 'ico-xs')}<span id="hud-coins">0</span></div>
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
              <div class="bar-fill" id="bar-boss" style="width:0%;background:linear-gradient(90deg,#f59e0b,#ffd65a)"></div>
              <div class="bar-text" id="txt-boss">500万粉毒舌探店博主</div>
            </div>
            <div class="hud-meta-row">
              <div class="equip-strip" id="hud-slots"></div>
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
            <p class="menu-dish-note">城市限定 <b>${CURRENT_CITY.dish}</b> · ${CURRENT_CITY.dishEffect}</p>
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
              <div class="starter-bar" id="starter-bar"></div>
            </div>
            <div class="starter-info" id="starter-info">
              <span class="starter-info-main" id="starter-desc"></span>
              <span class="starter-info-trait" id="starter-trait"></span>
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
            <button class="reroll-btn hidden" id="btn-reroll" type="button" aria-label="刷新强化"></button>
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
            <button class="btn btn-secondary" id="btn-settle-pause" type="button">提前收摊结算</button>
            <div class="pause-danger-row">
              <button class="btn btn-danger" id="btn-restart-pause" type="button">放弃并重开</button>
              <button class="btn btn-danger" id="btn-home-pause" type="button">放弃回首页</button>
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
          <div class="receipt" id="receipt-card">
            <h2><span id="rc-heading">夜市销冠小票</span><span class="grade-badge" id="rc-grade">S</span></h2>
            <div class="sub" id="rc-sub">营业时刻 19:00 · ${CURRENT_CITY.station}${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</div>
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
            <button class="r-dmg-toggle" id="btn-toggle-damage" type="button" aria-expanded="false">
              <span id="rc-dmg-summary">查看各菜品输出明细</span>
              <span class="r-dmg-arrow">▼</span>
            </button>
            <div class="r-dmg-panel hidden" id="rc-damage-panel"></div>
            <div class="stamp" id="rc-title">夜市新锐摊主</div>
            <div class="barcode"></div>
            <div class="sub" id="rc-foot" style="margin-bottom:0">感谢光临 · 欢迎明天继续来吃</div>
          </div>
          <div class="receipt-actions">
            <button class="btn btn-reward hidden" id="btn-double-coins" type="button">${ico(UI_ICONS.coin, 'ico-md')} 分享/看视频 · 本局金币 ×2</button>
            <button class="btn btn-primary" id="btn-again" type="button">${ico(UI_ICONS.fire, 'ico-md')} 再来一摊</button>
            <button class="btn btn-secondary btn-badge hidden" id="btn-upgrade-receipt" type="button">${ico(UI_ICONS.cart, 'ico-md')} 金币够了 · 去小吃车改造<span class="dot-new">可升级</span></button>
            <div class="btn-row">
              <button class="btn btn-secondary" id="btn-save-receipt" type="button">晒单/保存小票</button>
              <button class="btn btn-secondary" id="btn-home-receipt" type="button">返回首页</button>
            </div>
          </div>
        </div>
      </div>

      <div id="revive-overlay" class="overlay hidden" style="z-index:32">
        <div class="modal-box" style="max-width:340px">
          <div class="modal-head">
            <h2 class="modal-title">摊位差点爆单！</h2>
            <span class="pill" id="revive-hint">本局可续命 1 次</span>
          </div>
          <div class="modal-body" style="text-align:center">
            <div style="font-size:14px;color:#fff4dc;font-weight:800;line-height:1.6">看一段短片或分享给好友，立刻<strong>回满耐心原地复活</strong>，附带 3 秒无敌护体并震飞全场食客！</div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-reward" id="btn-revive-go" type="button">${ico(UI_ICONS.fire, 'ico-md')} 免费复活 · 回满耐心</button>
            <button class="btn btn-ghost" id="btn-revive-skip" type="button">不用了，直接打烊结算</button>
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
          <div class="modal-body" style="font-size:13px;line-height:1.65;color:#e5d8ec">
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
          <div class="receipt-preview-tip" id="receipt-preview-tip">长按下方小票图片保存到相册，发小红书晒单</div>
          <div class="receipt-preview-frame">
            <img id="receipt-preview-img" class="receipt-preview-img" alt="夜市结算小票" />
          </div>
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-download-receipt" type="button">直接下载图片</button>
            <button class="btn btn-secondary" id="btn-close-receipt-preview" type="button">返回结算</button>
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
            <div class="shop-hint hidden" id="shop-hint">金币不足 · 出摊赚金币后再来升级</div>
            <div id="shop-list" style="display:flex;flex-direction:column;gap:9px"></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" id="btn-close-shop" type="button">返回</button>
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
          <div class="modal-body has-fade">
            <div class="book-city-card" id="book-city-card">
              <div class="book-city-head">
                <span class="city-station-tag">${CURRENT_CITY.station}</span>
                <strong>${CURRENT_CITY.city} · ${CURRENT_CITY.mapName}</strong>
                <span class="city-hashtag">${CURRENT_CITY.hashtag}</span>
              </div>
              <div class="book-city-hook">${CURRENT_CITY.menuHook}</div>
              <div class="book-city-meta">
                <span>城市限定招牌菜：${CURRENT_CITY.dish}</span>
                <span>守关：${CURRENT_CITY.bossName}</span>
                <span>风物：${CURRENT_CITY.culture.join(' · ')}</span>
              </div>
              <div class="book-city-lore">${CURRENT_CITY.lore}</div>
            </div>
            <div class="book-banner" id="book-banner">局内合成招牌套餐即可点亮图鉴，每道永久投喂量 +2%</div>
            <div class="book-unlock hidden" id="book-unlock"></div>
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
  const reviveOverlay = $('revive-overlay');
  const rankOverlay = $('rank-overlay');
  const ageOverlay = $('age-overlay');
  let lastReceiptDataUrl = '';
  let lastReceiptName = '夜市小票.png';

  // 微信小游戏初始化 & 顶部胶囊按钮安全区避让
  platform.init();
  const wxInsets = platform.getCapsuleInsets();
  if (wxInsets.top > 0) stage.style.setProperty('--wx-top', `${wxInsets.top}px`);
  if (wxInsets.right > 0) stage.style.setProperty('--wx-right', `${wxInsets.right}px`);

  function showToast(msg: string) {
    const el = $('toast');
    el.textContent = msg;
    // 首页且无弹层时，提示浮在插画留白区，避免盖住顶部入口与底部面板
    const onHome =
      !menuOverlay.classList.contains('hidden') &&
      shopOverlay.classList.contains('hidden') &&
      bookOverlay.classList.contains('hidden') &&
      rankOverlay.classList.contains('hidden') &&
      ageOverlay.classList.contains('hidden');
    el.classList.toggle('menu-toast', onHome);
    if (onHome) {
      // 首页提示贴着底部面板上沿浮在插画留白处；等本轮 DOM 更新完成后再量高度，避免面板换行后遮挡入口
      requestAnimationFrame(() => {
        if (!el.classList.contains('show')) return;
        const stageTop = stage.getBoundingClientRect().top;
        const heroBottom = $('menu-city').getBoundingClientRect().bottom - stageTop;
        const panelTop = document.querySelector('.menu-panel')!.getBoundingClientRect().top - stageTop;
        el.style.top = `${Math.round(Math.max(heroBottom + 8, panelTop - 48))}px`;
      });
    } else {
      el.style.top = '';
    }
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
    if (inputMode === 'keyboard') {
      el.textContent = 'WASD / 方向键走位 · 空格颠勺滑步 · Esc 暂停';
      el.classList.remove('hidden', 'fade-out');
    } else {
      el.classList.add('hidden');
    }
    const guide = $('touch-guide');
    if (inputMode !== 'touch') guide.classList.add('hidden');
  }

  function hasAffordableUpgrade(): boolean {
    return save.mods.some((lv) => lv < MAX_MOD_LEVEL && save.coins >= modCost(lv));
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

  function openShop() {
    renderShop();
    shopOverlay.classList.remove('hidden');
  }

  function closeShop() {
    shopOverlay.classList.add('hidden');
  }

  function openBook() {
    renderBook();
    bookOverlay.classList.remove('hidden');
  }

  function closeBook() {
    bookOverlay.classList.add('hidden');
  }

  function openPause() {
    if (!game || game.result || game.choices.length) return;
    paused = true;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    renderPauseBuild();
    pauseOverlay.classList.remove('hidden');
  }

  function closePause() {
    paused = false;
    pauseOverlay.classList.add('hidden');
  }

  function renderPauseBuild() {
    if (!game) return;
    $('ps-time').textContent = formatDuration(game.time + game.overtime);
    $('ps-fed').textContent = `${game.fed} 人`;
    $('ps-coins').textContent = `${game.coins} 金币`;
    $('btn-settle-pause').textContent =
      game.coins > 0 ? `提前收摊结算（保留 ${game.coins} 金币）` : '提前收摊结算';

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
    if (autoReward > 0) {
      persistSave(save);
      showToast(`里程碑达成 · 自动入账 +${autoReward} 金币`);
    }

    $('menu-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} 金币 ${save.coins}`;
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
        sound.play('hex_hover');
        refreshMenu();
      };
      diffBar.appendChild(btn);
    }

    // 首页只展示已解锁主菜（带菜名），未解锁主菜与解锁条件统一收进图鉴
    if (!isWeaponUnlocked(save, starterIdx)) starterIdx = 0;
    const bar = $('starter-bar');
    bar.innerHTML = '';
    const unlockedWeapons: number[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) unlockedWeapons.push(i);
    bar.style.gridTemplateColumns = `repeat(${Math.min(unlockedWeapons.length, 4)}, minmax(0, 1fr))`;
    for (const i of unlockedWeapons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `starter-opt${starterIdx === i ? ' on' : ''}`;
      btn.title = `${dishes[i]} · ${DISH_ROLES[i]} · ${starterTraits[i]}`;
      btn.setAttribute('aria-label', `${starterIdx === i ? '已选主菜 ' : '选择主菜 '}${dishes[i]}`);
      btn.setAttribute('aria-pressed', starterIdx === i ? 'true' : 'false');
      btn.innerHTML = `<span class="starter-ico-wrap"><img class="starter-ico" src="${DISH_ICONS[i]}" alt="" /></span><span class="starter-name">${DISH_SHORT_NAMES[i]}</span>`;
      btn.onclick = () => {
        sound.play('hex_hover');
        starterIdx = i;
        prefs.starterIdx = i;
        persistPrefs(prefs);
        refreshMenu();
      };
      bar.appendChild(btn);
    }
    $('starter-desc').textContent = `${dishes[starterIdx]} · ${DISH_ROLES[starterIdx]}`;
    $('starter-trait').textContent = starterTraits[starterIdx];
  }

  function renderShop() {
    $('shop-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} 金币 ${save.coins}`;
    const list = $('shop-list');
    list.innerHTML = '';
    let anyLack = false;
    for (let i = 0; i < mods.length; i++) {
      const lv = save.mods[i] || 0;
      const cost = modCost(lv);
      const maxed = lv >= MAX_MOD_LEVEL;
      const lack = Math.max(0, cost - save.coins);
      if (!maxed && lack > 0) anyLack = true;
      const pips = Array.from({ length: MAX_MOD_LEVEL }, (_, p) => `<span class="shop-pip${p < lv ? ' on' : ''}"></span>`).join('');
      const statLine = maxed
        ? `当前 <strong>${modStatText(i, lv)}</strong>（已达最高级）`
        : lv === 0
          ? `升至 Lv.1：<strong>${modStatText(i, 1)}</strong>`
          : `${modStatText(i, lv)} → <strong>${modStatText(i, lv + 1)}</strong>`;
      const btnLabel = maxed ? '已满级' : `升级 · ${cost} 金币`;
      const btnCls = `buy-btn${maxed ? ' maxed' : lack > 0 ? ' lack' : ''}`;
      const row = document.createElement('div');
      row.className = 'shop-item';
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
          persistSave(save);
          sound.play(2);
          showToast(`${mods[i]} 升至 Lv.${save.mods[i]}`);
          renderShop();
          refreshMenu();
        } else if (lack > 0) {
          sound.play('hex_hover');
          showToast(`还差 ${lack} 金币，出摊赚金币后可升级`);
        }
      };
      list.appendChild(row);
    }
    $('shop-hint').classList.toggle('hidden', !anyLack);
  }

  function renderBook() {
    const unlocked = save.book.filter(Boolean).length;
    $('book-progress').textContent = `${unlocked} / ${WEAPON_COUNT} · +${unlocked * 2}% 投喂`;
    $('book-banner').textContent =
      unlocked >= WEAPON_COUNT
        ? `已集齐全部 ${WEAPON_COUNT} 道招牌套餐 · 全局永久 +${unlocked * 2}% 投喂`
        : '合成招牌套餐点亮图鉴 · 每道永久 +2% 投喂';
    // 首页隐藏的未解锁主菜，其解锁条件统一收进图鉴
    const unlockEl = $('book-unlock');
    const lockedWeapons: number[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (!isWeaponUnlocked(save, i)) lockedWeapons.push(i);
    if (lockedWeapons.length > 0) {
      unlockEl.classList.remove('hidden');
      unlockEl.innerHTML =
        `<div class="book-unlock-title">主菜解锁条件</div>` +
        lockedWeapons
          .map((i) => {
            const extra = i === 6 ? `（${Math.min(200, save.totalFed)}/200）` : '';
            return `<div class="book-unlock-row">${ico(DISH_ICONS[i], 'ico-sm')}<strong>${dishes[i]}</strong><span>${WEAPON_UNLOCK_HINTS[i]}${extra}</span></div>`;
          })
          .join('');
    } else {
      unlockEl.classList.add('hidden');
      unlockEl.innerHTML = '';
    }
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
            <span style="font-size:11px;color:#a89bb4">点亮后 +2% 投喂</span>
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
    game.enableRevivePrompt = true;
    paused = false;
    lastChoicesKey = '';
    lastSlotKey = '';
    choiceUnlockAt = 0;
    receiptShown = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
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
    game = null;
    paused = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
    keys.clear();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    hud.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    receiptOverlay.classList.add('hidden');
    receiptPreviewOverlay.classList.add('hidden');
    reviveOverlay.classList.add('hidden');
    levelOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    refreshMenu();
    if (openShopAfter) openShop();
  }

  function buildReceiptDataUrl(): { dataUrl: string; filename: string } | null {
    if (!game) return null;
    const isBlackGold = game.result === '夜市销冠' && game.difficulty === 2;
    const heading = receiptHeading(game.result);
    const dmgReport = game.getDamageReport();
    const dmgRows = dmgReport.filter((r) => r.damage > 0);
    const tableTop = 592;
    const tableEnd = tableTop + 72 + Math.max(1, dmgRows.length) * 32 + 10;
    const canvasHeight = Math.max(900, tableEnd + 224);
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = canvasHeight;
    const g = c.getContext('2d')!;
    const bg = isBlackGold ? '#17121b' : '#faf5e8';
    g.fillStyle = '#0d0912';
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
    $('receipt-preview-tip').textContent =
      inputMode === 'touch'
        ? '长按下方小票图片保存到相册，发小红书晒单'
        : '右键图片或点下方按钮保存高清小票';
    receiptPreviewOverlay.classList.remove('hidden');
  }

  function closeReceiptPreview() {
    receiptPreviewOverlay.classList.add('hidden');
  }

  function triggerDirectDownload() {
    if (!lastReceiptDataUrl) return;
    const a = document.createElement('a');
    a.href = lastReceiptDataUrl;
    a.download = lastReceiptName;
    a.click();
    showToast(inputMode === 'touch' ? '若未自动保存，请长按上方小票图片存相册' : '高清热敏小票已保存到本地');
  }

  $('btn-start').onclick = startRun;
  $('btn-again').onclick = startRun;
  $('btn-home-receipt').onclick = () => goHome(false);
  $('btn-upgrade-receipt').onclick = () => goHome(true);
  $('btn-toggle-damage').onclick = () => {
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
      : '<div class="book-banner">历史巅峰销冠榜 · 微信小游戏环境自动同步好友排行</div>';
    if (!records.length) {
      list.innerHTML = `${wxNote}<div style="text-align:center;color:#c9b8cf;font-size:13px;padding:24px 0">还没有营业记录，快出摊抢占夜市榜首！</div>`;
      return;
    }
    list.innerHTML =
      wxNote +
      records
        .map(
          (r, idx) => `
      <div class="rank-item">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="rank-idx">${idx + 1}</span>
          <div>
            <div style="font-weight:900;color:#fff4dc">${r.title} <span style="color:#ffd65a;font-size:11px">${r.grade}</span></div>
            <div style="font-size:11px;color:#c9b8cf">${DIFFICULTIES[r.difficulty]?.name ?? '夜市试营业'}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:900;color:#ffd65a">喂饱 ${r.fed} 人</div>
          <div style="font-size:11px;color:#c9b8cf">${r.coins} 金币</div>
        </div>
      </div>`
        )
        .join('');
  }

  $('btn-rank').onclick = () => {
    renderRank();
    rankOverlay.classList.remove('hidden');
  };
  const closeRank = () => rankOverlay.classList.add('hidden');
  $('btn-close-rank').onclick = closeRank;
  $('btn-close-rank-x').onclick = closeRank;
  rankOverlay.addEventListener('click', (e) => {
    if (e.target === rankOverlay) closeRank();
  });

  $('btn-age-tip').onclick = () => ageOverlay.classList.remove('hidden');
  const closeAge = () => ageOverlay.classList.add('hidden');
  $('btn-close-age').onclick = closeAge;
  $('btn-close-age-x').onclick = closeAge;
  ageOverlay.addEventListener('click', (e) => {
    if (e.target === ageOverlay) closeAge();
  });

  $('btn-revive-go').onclick = () => {
    if (!game || !game.pendingRevive) return;
    sound.unlock();
    platform.requestReward('revive', '我快在《夜市颠勺王》顶不住了，快来帮我加把火回满耐心！', () => {
      if (game && game.revive()) {
        reviveOverlay.classList.add('hidden');
        showToast('耐心回满！3 秒无敌护体！');
        updateHud();
      }
    });
  };
  $('btn-revive-skip').onclick = () => {
    if (!game || !game.pendingRevive) return;
    reviveOverlay.classList.add('hidden');
    game.declineRevive();
    updateHud();
  };

  $('btn-double-coins').onclick = () => {
    if (!game || game.doubleClaimed || game.coins <= 0) return;
    sound.unlock();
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
    if (game && platform.isWechat()) {
      platform.shareResult(`我在《夜市颠勺王》荣获「${game.title}」(${game.grade})，一局喂饱 ${game.fed} 人！`);
    }
    openReceiptPreview();
  };
  $('btn-download-receipt').onclick = triggerDirectDownload;
  $('btn-close-receipt-preview').onclick = closeReceiptPreview;
  receiptPreviewOverlay.addEventListener('click', (e) => {
    if (e.target === receiptPreviewOverlay) closeReceiptPreview();
  });
  $('btn-shop').onclick = openShop;
  $('btn-close-shop').onclick = closeShop;
  $('btn-close-shop-x').onclick = closeShop;
  shopOverlay.addEventListener('click', (e) => {
    if (e.target === shopOverlay) closeShop();
  });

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
  $('btn-restart-pause').onclick = startRun;
  $('btn-home-pause').onclick = () => goHome(false);

  function doReroll() {
    if (!game || !game.choices.length || performance.now() < choiceUnlockAt) return;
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
      platform.requestReward('reroll', '来《夜市颠勺王》帮我刷新一手招牌神装！', () => {
        if (game && game.grantAdReroll()) {
          showToast('激励刷新成功！');
          afterReroll();
        }
      });
    }
  }
  $('btn-reroll').onclick = doReroll;

  $('btn-settle-pause').onclick = () => {
    if (!game) return;
    paused = false;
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
      if (!receiptPreviewOverlay.classList.contains('hidden')) {
        closeReceiptPreview();
      } else if (!shopOverlay.classList.contains('hidden')) {
        closeShop();
      } else if (!bookOverlay.classList.contains('hidden')) {
        closeBook();
      } else if (paused) {
        closePause();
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
      setText(clockEl, `决战 · ${formatDuration(game.overtime)}`);
    } else {
      clockEl.classList.remove('boss-time');
      const remain = Math.max(0, BOSS_SPAWN_TIME - game.time);
      setText(clockEl, `${formatNightClock(game.time)} · 距博主 ${formatDuration(remain)}`);
    }
    // 高频更新数值只改文本节点，避免每 60ms 重新解析 innerHTML 并重建金币图标
    setText($('hud-fed'), `${game.fed}`);
    setText($('hud-coins'), `${game.coins}`);
    setText($('txt-lv'), `Lv.${game.level}`);

    const xpPct = Math.max(0, Math.min(100, (game.xp / game.need) * 100));
    $('bar-xp').style.width = `${xpPct}%`;
    setText($('txt-xp'), `经验 ${Math.floor(game.xp)} / ${game.need}`);
    $('xp-strip').classList.toggle('near', xpPct >= 80);

    const hpPct = Math.max(0, Math.min(100, (game.hp / game.max) * 100));
    $('bar-hp').style.width = `${hpPct}%`;
    const shieldTxt = game.shield > 0 ? ` +盾${Math.ceil(game.shield)}` : '';
    setText($('txt-hp'), `耐心 ${Math.ceil(game.hp)}/${game.max}${shieldTxt}`);

    const heatPct = game.fever > 0 ? Math.min(100, (game.fever / 8) * 100) : Math.min(100, (game.heat / game.heatThreshold) * 100);
    $('bar-heat').style.width = `${heatPct}%`;
    setText($('txt-heat'), game.fever > 0 ? `爆单 ${game.fever.toFixed(1)}s` : `锅气 ${Math.floor(heatPct)}%`);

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

    // 顶部固定单一消息位：博主挑衅 > 经营播报 > Boss 二阶段弹幕，同一时刻只显示一条
    const notice = $('hud-notice');
    const rival = $('rival-banner');
    const danmakuEl = $('boss-danmaku');
    const secToRush = 45 - (game.time % 45);
    let noticeText = '';
    if (game.messageTime > 0 && game.notice) {
      noticeText = game.notice;
    } else if (game.banquet) {
      noticeText = `团建大圆桌 · 坚持 ${game.banquet.progress.toFixed(1)}/${game.banquet.need}s (剩 ${Math.ceil(game.banquet.timeLeft)}s)`;
    } else if (game.rush > 0) {
      noticeText = `爆单客流潮 · 剩 ${Math.ceil(game.rush)}s`;
    } else if (game.time > 10 && game.time < BOSS_SPAWN_TIME - 5 && secToRush <= 3) {
      noticeText = `客流高峰 ${Math.ceil(secToRush)} 秒后涌来！`;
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
        if (wasHidden) choiceUnlockAt = performance.now() + 280;
        $('level-title').textContent = game.chest ? '开启热搜宝箱' : '选择一个强化';
        $('level-badge').textContent = `Lv.${game.level}`;
        renderLoadoutIcons($('level-loadout'), game);

        const rerollSvg =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M16 16h5v5"/></svg>';
        const rerollBtn = $('btn-reroll') as HTMLButtonElement;
        if (game.rerolls > 0) {
          rerollBtn.classList.remove('hidden', 'ad-reroll');
          rerollBtn.innerHTML = `${rerollSvg}<span class="reroll-count">${game.rerolls}</span>`;
          rerollBtn.setAttribute('aria-label', `刷新强化，剩余 ${game.rerolls} 次`);
        } else if (game.adRerollsLeft > 0) {
          rerollBtn.classList.remove('hidden');
          rerollBtn.classList.add('ad-reroll');
          rerollBtn.innerHTML = `${rerollSvg}<span class="reroll-count">赠</span>`;
          rerollBtn.setAttribute('aria-label', `看视频或分享免费再刷 1 次（剩 ${game.adRerollsLeft} 次）`);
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
            <span class="hex-crown"></span>
            <span class="hex-gem"></span>
            ${keyHint}
            <div class="choice-badge">${m.badge}</div>
            <div class="choice-ico-wrap"><div class="choice-ico">${ico(m.icon, 'ico-lg')}</div></div>
            <div class="choice-name">${m.title}</div>
            <div class="card-rule"></div>
            <div class="choice-desc">${m.desc}</div>
          `;
          card.onmouseenter = () => sound.play('hex_hover');
          card.onclick = () => {
            if (performance.now() < choiceUnlockAt) return;
            sound.unlock();
            game?.choose(cid);
            updateHud();
          };
          list.appendChild(card);
        });
        levelOverlay.classList.remove('hidden');
      } else {
        levelOverlay.classList.add('hidden');
      }
    }

    // 倒地复活挽留弹窗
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
      victoryOverlay.classList.add('hidden');
      reviveOverlay.classList.add('hidden');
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

      // 结算金币翻倍激励入口 & 去改造直达按钮
      $('btn-double-coins').classList.toggle('hidden', game.coins <= 0 || game.doubleClaimed);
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

    // 10. 夜市头顶灯笼串、边缘柔暗角聚焦与 Fever/进化光幕（渐变对象按视口尺寸缓存复用）
    drawLanterns(now);
    if (!vigGrad) {
      vigGrad = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.62, cx, cy, Math.max(cx, cy) * 1.15);
      vigGrad.addColorStop(0, 'rgba(10, 6, 16, 0)');
      vigGrad.addColorStop(1, 'rgba(10, 6, 16, 0.34)');
    }
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, VIEW_W, viewH);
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
