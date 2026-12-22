import { setupUpdates } from './web/updates';
import { dashGesture } from './web/dash';
import {
  BOSS_DANMAKU,
  BOSS_SPAWN_TIME,
  BRANCH_BASE,
  BUFF_DROPS,
  CURRENT_CITY,
  DIFFICULTIES,
  CHARACTERS,
  Game,
  HEX_AUGMENTS,
  MAX_MOD_LEVEL,
  MAX_SLOTS,
  MAX_WEAPON_LV,
  MILESTONES,
  SYNERGY_INFO,
  Save,
  SynergyId,
  TAU,
  WEAPON_COUNT,
  WEAPON_UNLOCK_HINTS,
  advancedSpiceTotal,
  advancedSpices,
  buy,
  claimMilestone,
  dishes,
  effects,
  isAdvancedSpiceUnlocked,
  isCharacterUnlocked,
  isDifficultyUnlocked,
  isWeaponUnlocked,
  prepBansOpen,
  stampId,
  syncCharacterUnlocks,
  lore,
  modCost,
  mods,
  names,
  packageEffects,
  packageNames,
  refundMods,
  restore,
  serializeSave,
  spentModCoins,
  spiceTotalEffect,
  spices,
  starterTraits,
  formatStoveLine,
} from './assets/scripts/game';
import {
  ADV_SPICE_ICONS,
  BUFF_ICONS,
  CHEF_CARTS,
  CHEF_ICONS,
  DISH_ICONS,
  FxPool,
  MOD_ICONS,
  NightMarketBGM,
  SPICE_ICONS,
  SoundEngine,
  UI_ICONS,
} from './assets/scripts/polish';
import { buffArrowTag, drawBuffGlyph, drawCameraShot } from './web/renderer';
import { ico, gameShell } from './web/modals';
import {
  CHEF_ACTIVE_SHORT,
  CHOICE_META,
  recipeLabel,
  DIFF_SHORT,
  DISH_CARD_ROLES,
  DISH_ROLES,
  DISH_SHORT_NAMES,
  DISH_SHORT_ROLES,
  GAME_TITLE,
  SPICE_DELTA_DESC,
  SPICE_MAX_DESC,
} from './web/meta';
import { STYLES } from './web/styles';
import { buildReceiptDataUrl, drawRoundBar, formatDamageNum, formatDuration, formatNightClock, receiptHeading } from './web/receipt';
import { platform } from './assets/scripts/platform';


const STORAGE_KEY = 'night_market_chef_save_v1';
const PREFS_KEY = 'night_market_chef_prefs_v1';
const VIEW_W = 750;

interface Prefs {
  starterIdx: number;
  difficultyIdx: number;
  muted: boolean;
  swipeDash?: boolean;
}

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}');
    return {
      starterIdx: Math.max(0, Math.min(WEAPON_COUNT - 1, Number(raw?.starterIdx) | 0)),
      difficultyIdx: Math.max(0, Math.min(DIFFICULTIES.length - 1, Number(raw?.difficultyIdx) | 0)),
      muted: raw?.muted === true,
      swipeDash: raw?.swipeDash === true,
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
  if (idx === 0) return formatStoveLine(lv);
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

function spiceLabel(i: number): string {
  return i < WEAPON_COUNT ? spices[i] : advancedSpices[i - WEAPON_COUNT];
}

function spiceIcon(i: number): string {
  return i < WEAPON_COUNT ? SPICE_ICONS[i] : ADV_SPICE_ICONS[i - WEAPON_COUNT] || SPICE_ICONS[i % WEAPON_COUNT];
}

function persistSave(save: Save) {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeSave(save));
  } catch {
    // 忽略无痕模式或存储满的异常
  }
}

export function mountWebGame() {
  const styleEl = document.createElement('style');
  styleEl.textContent = STYLES;
  document.head.appendChild(styleEl);

  const app = document.getElementById('app') || document.body;
  app.innerHTML = gameShell();

  const stage = document.getElementById('stage') as HTMLDivElement;
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = (canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'))!;
  const sound = new SoundEngine();
  const fx = new FxPool();
  const bgm = new NightMarketBGM();

  let save = loadSave();
  const prefs = loadPrefs();
  sound.muted = prefs.muted;

  let game: Game | null = null;
  let paused = false;
  let viewH = 1334;
  // 动态渲染清晰度（1 = 设备物理像素对齐，上限 1.5x；卡顿时自动降到 0.65）
  let renderQuality = 1;
  let lanternGlowGrad: CanvasGradient | null = null;
  const shotGrad: {
    tea?: CanvasGradient;
    teaEvo?: CanvasGradient;
  } = {};
  let lastChoicesKey = '';
  let lastSlotKey = '';
  let lastSynHtml = '';
  let lastBuffStructKey = '';
  let lastComboKey = '';
  let lastXpScale = -1;
  let lastHpScale = -1;
  let lastHeatScale = -1;
  let lastBossScale = -1;
  let lastDashOffset = '';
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
  const cartPacks = CHEF_CARTS.map((src) => loadSpritePack(src, ['flash']));
  const plazaMap = loadImg('./sprites/plaza_map.jpg');
  // 预暗化离线大地图：一次性把 24% 夜色压暗烘进离屏画布，每帧省掉一整屏百万像素 alpha fillRect
  let plazaBaked: HTMLCanvasElement | null = null;
  const bakePlazaMap = () => {
    if (plazaBaked || !plazaMap.complete || !plazaMap.naturalWidth) return;
    const c = document.createElement('canvas');
    c.width = plazaMap.naturalWidth;
    c.height = plazaMap.naturalHeight;
    const g = c.getContext('2d', { alpha: false });
    if (!g) return;
    g.drawImage(plazaMap, 0, 0);
    g.fillStyle = 'rgba(14, 10, 22, 0.24)';
    g.fillRect(0, 0, c.width, c.height);
    plazaBaked = c;
  };
  plazaMap.onload = bakePlazaMap;
  if (plazaMap.complete && plazaMap.naturalWidth > 0) bakePlazaMap();

  // 低分辨率全屏光幕离屏缓存（160x280 硬件双线性拉伸铺满全屏，省掉每帧 4 层全屏径向渐变逐像素计算）
  function makeScreenGlowTex(innerRatio: number, stops: [number, string][]): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 280;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(80, 140, 80 * innerRatio, 80, 140, 154);
    for (const [offset, color] of stops) gr.addColorStop(offset, color);
    g.fillStyle = gr;
    g.fillRect(0, 0, 160, 280);
    return c;
  }
  const vigTex = makeScreenGlowTex(0.62, [
    [0, 'rgba(14, 9, 8, 0)'],
    [1, 'rgba(14, 9, 8, 0.34)'],
  ]);
  const feverTex = makeScreenGlowTex(0.55, [
    [0, 'rgba(255, 136, 40, 0)'],
    [1, 'rgba(255, 118, 36, 1)'],
  ]);
  const goldenTex = makeScreenGlowTex(0.58, [
    [0, 'rgba(255, 214, 90, 0)'],
    [1, 'rgba(255, 206, 72, 0.92)'],
  ]);
  const lowHpTex = makeScreenGlowTex(0.52, [
    [0, 'rgba(232, 68, 52, 0)'],
    [1, 'rgba(232, 54, 42, 0.92)'],
  ]);

  // 飘字离屏贴图缓存（LRU 上限 180 条）：把高开销的 strokeText+fillText 离线预渲染，战局内零 save/restore 与零字体切换
  interface TextSpriteEntry {
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
  }
  const textSpriteCache = new Map<string, TextSpriteEntry>();
  const bubbleWidthCache = new Map<string, number>();
  function getTextSprite(label: string, color: string, tier: 'crit' | 'dmg' | 'praise'): TextSpriteEntry {
    const key = `${tier}|${color}|${label}`;
    const hit = textSpriteCache.get(key);
    if (hit) return hit;
    if (textSpriteCache.size >= 180) {
      const oldest = textSpriteCache.keys().next().value;
      if (oldest !== undefined) textSpriteCache.delete(oldest);
    }
    const fontSize = tier === 'crit' ? 22 : tier === 'dmg' ? 16 : 18;
    const strokeW = tier === 'crit' ? 5 : 4;
    const font = `900 ${fontSize}px "PingFang SC", sans-serif`;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = font;
    const tw = Math.ceil(g.measureText(label).width);
    const pad = strokeW + 6;
    const w = Math.max(24, tw + pad * 2);
    const h = Math.ceil(fontSize * 1.45) + pad;
    c.width = w;
    c.height = h;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#1b0f16';
    g.lineWidth = strokeW;
    g.strokeText(label, w / 2, h / 2);
    g.fillStyle = color;
    g.fillText(label, w / 2, h / 2);
    const entry = { canvas: c, w, h };
    textSpriteCache.set(key, entry);
    return entry;
  }
  function getBubbleWidth(text: string, large: boolean): number {
    const key = `${large ? 'L' : 'S'}|${text}`;
    const hit = bubbleWidthCache.get(key);
    if (hit !== undefined) return hit;
    ctx.font = large ? 'bold 12px "PingFang SC", sans-serif' : 'bold 11px "PingFang SC", sans-serif';
    const w = Math.ceil(ctx.measureText(text).width) + 14;
    if (bubbleWidthCache.size > 160) bubbleWidthCache.clear();
    bubbleWidthCache.set(key, w);
    return w;
  }
  const buffSprites: Record<string, HTMLImageElement> = {};
  for (const [bid, src] of Object.entries(BUFF_ICONS)) buffSprites[bid] = loadImg(src);
  ['./sprites/ui/card_silver.png', './sprites/ui/card_gold.png', './sprites/ui/card_prism.png', UI_ICONS.stamp].forEach(loadImg);
  CHEF_ICONS.forEach(loadImg);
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
    loadSpritePack('./sprites/guest_vip.png', ['flash', 'fire', 'slow', 'fed']),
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
  const whiteBrothPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,250,235,0.58)'],
    [0.62, 'rgba(220,236,214,0.42)'],
    [1, 'rgba(180,210,185,0)'],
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
  const dashWaveTex = makeRadialTex(128, [
    [0, 'rgba(255,224,110,0)'],
    [0.52, 'rgba(255,214,90,0)'],
    [0.74, 'rgba(255,158,64,0.34)'],
    [0.88, 'rgba(255,236,156,0.72)'],
    [1, 'rgba(255,214,90,0)'],
  ]);
  const buffAuraTex = makeRadialTex(128, [
    [0, 'rgba(255,224,128,0.54)'],
    [0.45, 'rgba(255,176,68,0.24)'],
    [0.8, 'rgba(255,146,48,0.08)'],
    [1, 'rgba(255,146,48,0)'],
  ]);
  const buffRippleTex = makeRadialTex(128, [
    [0, 'rgba(255,224,128,0)'],
    [0.64, 'rgba(255,224,128,0)'],
    [0.82, 'rgba(255,224,128,0.48)'],
    [0.92, 'rgba(255,244,200,0.28)'],
    [1, 'rgba(255,224,128,0)'],
  ]);
  const softSparkGoldTex = makeRadialTex(64, [
    [0, 'rgba(255,253,238,0.95)'],
    [0.32, 'rgba(255,216,102,0.58)'],
    [0.68, 'rgba(255,168,62,0.16)'],
    [1, 'rgba(255,168,62,0)'],
  ]);
  const shieldDomeTex = makeRadialTex(144, [
    [0, 'rgba(125,211,252,0.05)'],
    [0.68, 'rgba(125,211,252,0.14)'],
    [0.86, 'rgba(186,230,253,0.56)'],
    [0.95, 'rgba(224,242,254,0.35)'],
    [1, 'rgba(125,211,252,0)'],
  ]);
  const perfectDashTex = makeRadialTex(144, [
    [0, 'rgba(255,224,102,0)'],
    [0.68, 'rgba(255,224,102,0)'],
    [0.84, 'rgba(255,214,90,0.44)'],
    [0.93, 'rgba(255,248,200,0.52)'],
    [1, 'rgba(255,214,90,0)'],
  ]);
  const chiliPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,96,46,0.34)'],
    [0.65, 'rgba(220,56,28,0.22)'],
    [1, 'rgba(180,36,20,0)'],
  ]);
  const saucePoolTex = makeRadialTex(128, [
    [0, 'rgba(234,92,16,0.4)'],
    [0.68, 'rgba(214,72,14,0.26)'],
    [0.9, 'rgba(255,168,72,0.18)'],
    [1, 'rgba(234,88,12,0)'],
  ]);
  const teaMistTex = makeRadialTex(128, [
    [0, 'rgba(167,243,208,0.24)'],
    [0.6, 'rgba(134,239,172,0.22)'],
    [0.86, 'rgba(186,230,196,0.34)'],
    [1, 'rgba(134,239,172,0)'],
  ]);
  const sugarPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,216,96,0.34)'],
    [0.68, 'rgba(245,176,48,0.22)'],
    [0.9, 'rgba(255,232,148,0.22)'],
    [1, 'rgba(245,176,48,0)'],
  ]);
  const hotpotWarnTex = makeRadialTex(128, [
    [0, 'rgba(255,108,48,0.32)'],
    [0.58, 'rgba(255,86,36,0.16)'],
    [0.84, 'rgba(255,142,72,0.44)'],
    [1, 'rgba(255,92,42,0)'],
  ]);

  function makeCometTex(tailRgba: string, midRgba: string, headRgba: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 36;
    const g = c.getContext('2d')!;
    // 柔边渐细水滴彗星尾焰（左端尖尾完全透明，右端圆头柔亮）
    const grad = g.createLinearGradient(0, 18, 92, 18);
    grad.addColorStop(0, tailRgba);
    grad.addColorStop(0.58, midRgba);
    grad.addColorStop(1, headRgba);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(4, 18);
    g.quadraticCurveTo(46, 5, 86, 11);
    g.arc(84, 18, 7, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(46, 31, 4, 18);
    g.closePath();
    g.fill();
    // 中心柔亮芯带
    const core = g.createLinearGradient(22, 18, 90, 18);
    core.addColorStop(0, 'rgba(255,255,255,0)');
    core.addColorStop(0.7, midRgba);
    core.addColorStop(1, 'rgba(255,255,255,0.88)');
    g.fillStyle = core;
    g.beginPath();
    g.moveTo(22, 18);
    g.quadraticCurveTo(56, 13, 86, 15.5);
    g.arc(85, 18, 2.5, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(56, 23, 22, 18);
    g.closePath();
    g.fill();
    return c;
  }
  const xpTrailTex = makeCometTex('rgba(56,189,248,0)', 'rgba(56,189,248,0.45)', 'rgba(224,242,254,0.92)');
  const xpBigTrailTex = makeCometTex('rgba(168,85,247,0)', 'rgba(110,231,183,0.52)', 'rgba(245,208,254,0.94)');
  const coinTrailTex = makeCometTex('rgba(255,176,32,0)', 'rgba(255,196,64,0.5)', 'rgba(255,248,196,0.94)');
  const skewerTrailTex = makeCometTex('rgba(255,96,24,0)', 'rgba(255,126,44,0.62)', 'rgba(255,244,200,0.94)');
  const skewerEvoTrailTex = makeCometTex('rgba(255,168,36,0)', 'rgba(255,214,90,0.72)', 'rgba(255,252,224,0.96)');
  const beefTrailTex = makeCometTex('rgba(255,188,64,0)', 'rgba(255,206,96,0.5)', 'rgba(255,244,192,0.86)');
  const dashTrailTex = makeCometTex('rgba(255,152,48,0)', 'rgba(255,204,84,0.48)', 'rgba(255,248,210,0.82)');

  function makeBladeSpinTex(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    // 双弧渐隐月牙风刃（完全替代生硬细弧线）
    for (let k = 0; k < 2; k++) {
      g.save();
      g.translate(64, 64);
      g.rotate(k * Math.PI);
      const steps = 18;
      for (let i = 0; i < steps; i++) {
        const u0 = i / steps;
        const u1 = (i + 1) / steps;
        const a0 = u0 * Math.PI * 0.85;
        const a1 = u1 * Math.PI * 0.85;
        const alpha = Math.sin(u1 * Math.PI) * 0.55;
        const w = 1.5 + Math.sin(u1 * Math.PI) * 9.5;
        g.strokeStyle = `rgba(255, 224, 128, ${alpha.toFixed(3)})`;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(0, 0, 48, a0, a1);
        g.stroke();
      }
      g.restore();
    }
    return c;
  }
  const bladeSpinTex = makeBladeSpinTex();

  function makeChargeLaneTex(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 48;
    const g = c.getContext('2d')!;
    // 柔和渐变红色危险通道带（无生硬虚线段）
    const vg = g.createLinearGradient(0, 0, 0, 48);
    vg.addColorStop(0, 'rgba(255,68,68,0)');
    vg.addColorStop(0.24, 'rgba(255,72,64,0.22)');
    vg.addColorStop(0.5, 'rgba(255,112,86,0.46)');
    vg.addColorStop(0.76, 'rgba(255,72,64,0.22)');
    vg.addColorStop(1, 'rgba(255,68,68,0)');
    g.fillStyle = vg;
    g.fillRect(0, 0, 256, 48);
    // 末端向远端平滑淡出
    g.globalCompositeOperation = 'destination-in';
    const hg = g.createLinearGradient(0, 0, 256, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0.95)');
    hg.addColorStop(0.72, 'rgba(0,0,0,0.75)');
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hg;
    g.fillRect(0, 0, 256, 48);
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  const chargeLaneTex = makeChargeLaneTex();

  function makeOrbTex(tier: 'xp_s' | 'xp_m' | 'xp_l' | 'coin_s' | 'coin_l'): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d')!;
    const cx = 24;
    const cy = 24;
    if (tier === 'coin_s' || tier === 'coin_l') {
      const big = tier === 'coin_l';
      const halo = g.createRadialGradient(cx, cy, 2, cx, cy, big ? 23 : 19);
      halo.addColorStop(0, big ? 'rgba(255,216,86,0.68)' : 'rgba(255,214,90,0.48)');
      halo.addColorStop(1, 'rgba(255,180,48,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 48, 48);
      const r = big ? 11.5 : 8.5;
      const body = g.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r);
      body.addColorStop(0, '#fff5ba');
      body.addColorStop(0.45, '#ffd45a');
      body.addColorStop(1, '#d97706');
      g.fillStyle = body;
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.fill();
      g.fillStyle = '#92400e';
      g.fillRect(cx - (big ? 3.2 : 2.2), cy - (big ? 3.2 : 2.2), big ? 6.4 : 4.4, big ? 6.4 : 4.4);
      g.fillStyle = 'rgba(255,253,235,0.88)';
      g.beginPath();
      g.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.28, r * 0.16, -0.6, 0, TAU);
      g.fill();
      return c;
    }
    const isLarge = tier === 'xp_l';
    const isMid = tier === 'xp_m';
    const haloColor = isLarge ? 'rgba(216,140,255,0.68)' : isMid ? 'rgba(74,222,178,0.58)' : 'rgba(96,198,255,0.48)';
    const halo = g.createRadialGradient(cx, cy, 2, cx, cy, isLarge ? 23 : isMid ? 21 : 18);
    halo.addColorStop(0, haloColor);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 48, 48);
    const rx = isLarge ? 10.5 : isMid ? 8.8 : 7.2;
    const ry = isLarge ? 13 : isMid ? 11 : 8.6;
    const fill = g.createRadialGradient(cx - 2.5, cy - 3.5, 1, cx, cy, ry);
    if (isLarge) {
      fill.addColorStop(0, '#fef0ff');
      fill.addColorStop(0.42, '#d946ef');
      fill.addColorStop(1, '#6b21a8');
    } else if (isMid) {
      fill.addColorStop(0, '#ecfdf5');
      fill.addColorStop(0.45, '#34d399');
      fill.addColorStop(1, '#047857');
    } else {
      fill.addColorStop(0, '#f0f9ff');
      fill.addColorStop(0.48, '#38bdf8');
      fill.addColorStop(1, '#0369a1');
    }
    g.fillStyle = fill;
    g.beginPath();
    if (isLarge || isMid) {
      // 菱形多面经验晶石，一眼区分聚合后的丰厚面额
      g.moveTo(cx, cy - ry);
      g.lineTo(cx + rx, cy);
      g.lineTo(cx, cy + ry);
      g.lineTo(cx - rx, cy);
      g.closePath();
    } else {
      g.arc(cx, cy, rx, 0, TAU);
    }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.beginPath();
    g.ellipse(cx - rx * 0.28, cy - ry * 0.28, rx * 0.3, ry * 0.18, -0.5, 0, TAU);
    g.fill();
    return c;
  }
  const xpOrbTex = makeOrbTex('xp_s');
  const xpOrbMidTex = makeOrbTex('xp_m');
  const xpOrbBigTex = makeOrbTex('xp_l');
  const coinOrbTex = makeOrbTex('coin_s');
  const coinOrbBigTex = makeOrbTex('coin_l');

  const keys = new Set<string>();
  const joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };

  const $ = (id: string) => document.getElementById(id)!;
  const setText = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const hud = $('hud');
  const hudClock = $('hud-clock');
  const hudClockTxt = $('hud-clock-txt');
  const hudFed = $('hud-fed');
  const hudCoins = $('hud-coins');
  const txtLv = $('txt-lv');
  const barXp = $('bar-xp');
  const xpStrip = $('xp-strip');
  const barHp = $('bar-hp');
  const txtHp = $('txt-hp');
  const barHeat = $('bar-heat');
  const txtHeat = $('txt-heat');
  const bossWrap = $('boss-wrap');
  const barBoss = $('bar-boss');
  const txtBoss = $('txt-boss');
  const hudSlots = $('hud-slots');
  const hudSyn = $('hud-synergy');
  const hudBuffs = $('hud-buffs');
  const dashBtnEl = $('btn-dash');
  const dashNameEl = $('dash-name');
  const dashSubEl = $('dash-sub');
  const ringFgEl = $('dash-ring-fg');
  const touchGuideEl = $('touch-guide');
  const guideLabelEl = $('touch-guide-label');
  const hudHintEl = $('hud-hint');
  const hudComboEl = $('hud-combo');
  const hudNoticeEl = $('hud-notice');
  const rivalBannerEl = $('rival-banner');
  const rivalTextEl = $('rival-text');
  const bossDanmakuEl = $('boss-danmaku');
  const danmakuItemEl = $('danmaku-item');
  const buffTextNodes = new Map<string, HTMLElement>();
  const menuOverlay = $('menu-overlay');
  const levelOverlay = $('level-overlay');
  const pauseOverlay = $('pause-overlay');
  const victoryOverlay = $('victory-overlay');
  const receiptOverlay = $('receipt-overlay');
  const receiptPreviewOverlay = $('receipt-preview-overlay');
  const shopOverlay = $('shop-overlay');
  const bookOverlay = $('book-overlay');
  const starterOverlay = $('starter-overlay');
  const chefOverlay = $('chef-overlay');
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

  // 平台初始化 & 顶部胶囊按钮安全区避让（微信同步 / 小红书 getWindowInfo 异步）
  platform.init();
  void platform.applyCapsuleInsets(stage);

  // 首次用户交互解锁音频上下文：浏览器/小工具容器禁止自动播放，首个点击或触摸后大厅 BGM 即可响起
  const unlockAudioOnce = () => sound.unlock();
  document.addEventListener('pointerdown', unlockAudioOnce, { once: true });
  document.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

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
    const label = sound.muted ? '已静音，点击开启声音' : '声音已开，点击静音';
    const menuBtn = document.getElementById('btn-mute-menu');
    if (menuBtn) {
      menuBtn.innerHTML = `${ico(sound.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn, 'ico-sm')}<span>${sound.muted ? '静音' : '音效'}</span>`;
      menuBtn.classList.toggle('is-muted', sound.muted);
      menuBtn.setAttribute('aria-label', label);
      menuBtn.title = label;
    }
    const pauseBtn = document.getElementById('btn-mute-pause');
    if (pauseBtn) {
      pauseBtn.innerHTML = ico(sound.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn, 'ico');
      pauseBtn.setAttribute('aria-label', label);
      pauseBtn.title = label;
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
    // 电脑高分屏（Retina 2x/3x）封顶在 1.5x 且总像素 <= 115 万，肉眼保持锐利同时显著减轻 GPU 像素填充压力
    const baseDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const deviceDpr = baseDpr * renderQuality;
    viewH = Math.max(900, Math.round((VIEW_W * rect.height) / cssW));
    let targetW = Math.max(240, Math.round(cssW * deviceDpr));
    let scale = targetW / VIEW_W;
    let targetH = Math.max(1, Math.round(viewH * scale));
    const maxPixels = 1_150_000 * renderQuality * renderQuality;
    if (targetW * targetH > maxPixels) {
      const shrink = Math.sqrt(maxPixels / (targetW * targetH));
      targetW = Math.max(240, Math.round(targetW * shrink));
      scale = targetW / VIEW_W;
      targetH = Math.max(1, Math.round(viewH * scale));
    }
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (game) game.height = viewH;
    lanternGlowGrad = null;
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
    $('book-progress').classList.toggle('hidden', !isRecipes);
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
    dashGesture.cancel();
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
    const chef = CHARACTERS[game.characterId] || CHARACTERS[0];
    $('ps-chef').innerHTML = `
      <img src="${CHEF_ICONS[game.characterId] || CHEF_ICONS[0]}" alt="" />
      <div class="pause-chef-meta">
        <div class="pause-chef-name">${chef.name} · ${chef.title}（${chef.active}）</div>
        <div class="pause-chef-sub">${chef.passive}</div>
      </div>
    `;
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
      const branch = recipeLabel(game, i);
      const branchTag = branch ? ` · ${branch}` : '';
      const mastery = game.weaponMastery[i] || 0;
      const rightLabel = isEvo
        ? `${game.golden[i] ? '黄金配方' : '招牌套餐'}${mastery > 0 ? ` +${mastery}` : ''}`
        : `Lv.${lv}/${game.hasHex(100) ? Math.max(lv, 4) : MAX_WEAPON_LV}`;
      const row = document.createElement('div');
      row.className = 'build-row';
      row.innerHTML = `
        <div class="build-left">${ico(DISH_ICONS[i], 'ico-md')}<span>${isEvo ? packageNames[i] : dishes[i]}${branchTag}</span></div>
        <div class="build-right${isEvo ? ' evo' : ''}">${rightLabel}</div>
      `;
      wEl.appendChild(row);
    }

    const pTitle = $('ps-spices-title');
    const pEl = $('ps-spices');
    pEl.innerHTML = '';
    let hasAnySpice = false;
    for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) {
      if (!game.passives[i]) continue;
      hasAnySpice = true;
      const chip = document.createElement('span');
      chip.className = 'pause-spice-chip';
      chip.innerHTML = `${ico(spiceIcon(i), 'ico-xs')} ${spiceLabel(i)} Lv.${game.passives[i]}`;
      pEl.appendChild(chip);
    }
    pTitle.classList.toggle('hidden', !hasAnySpice);
    pEl.classList.toggle('hidden', !hasAnySpice);

    const hTitle = $('ps-hex-title');
    const hEl = $('ps-hexes');
    hEl.innerHTML = '';
    let hasAnyHex = false;
    for (let i = 0; i < HEX_AUGMENTS.length; i++) {
      if (!game.hexes[i]) continue;
      hasAnyHex = true;
      const h = HEX_AUGMENTS[i];
      const chip = document.createElement('span');
      chip.className = 'pause-spice-chip';
      chip.title = h.desc;
      chip.textContent = h.name;
      hEl.appendChild(chip);
    }
    hTitle.classList.toggle('hidden', !hasAnyHex);
    hEl.classList.toggle('hidden', !hasAnyHex);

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
    // 小红书容器展示官方分享入口
    $('btn-share-app').classList.toggle('hidden', !platform.hasXhsShare());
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

    coinChip.innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')}<span class="menu-coin-val">${save.coins}</span>`;
    coinChip.setAttribute('aria-label', `当前金币 ${save.coins}`);
    const unlocked = save.book.filter(Boolean).length;
    const bookCountEl = $('menu-book-count');
    bookCountEl.textContent = unlocked > 0 ? `${unlocked} / ${WEAPON_COUNT}` : '';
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
    if (!isCharacterUnlocked(save, save.chef || 0)) save.chef = 0;
    const chefIdx = save.chef || 0;
    const chef = CHARACTERS[chefIdx];
    $('chef-pick-ico').innerHTML = `<img class="chef-ico" src="${CHEF_ICONS[chefIdx]}" alt="" />`;
    $('chef-desc').textContent = chef.name;
    $('chef-sub').textContent = chef.title;
    $('btn-chef-pick').setAttribute('aria-label', `更换摊主：当前 ${chef.name}，${chef.title}，${chef.blurb}`);
    $('starter-desc').textContent = dishes[starterIdx];
    $('starter-sub').textContent = DISH_SHORT_ROLES[starterIdx];
    $('starter-pick-go').innerHTML = `${!selectedFresh && anyFresh ? '<span class="starter-fresh-dot" title="有新解锁主菜"></span>' : ''}<i class="starter-chev" aria-hidden="true">›</i>`;
    $('btn-starter-pick').setAttribute(
      'aria-label',
      `更换主菜：当前 ${dishes[starterIdx]}，${DISH_ROLES[starterIdx]}，${starterTraits[starterIdx]}`
    );
  }

  function renderStarterPicker() {
    if (!isWeaponUnlocked(save, starterIdx)) starterIdx = 0;
    const grid = $('starter-picker-grid');
    let openCount = 0;
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) openCount++;
    $('starter-picker-count').textContent = `${openCount} 道可选`;
    grid.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const unlocked = isWeaponUnlocked(save, i);
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = unlocked && starterIdx === i;
      btn.className = `starter-card${selected ? ' on' : ''}${unlocked ? '' : ' locked'}`;
      btn.disabled = !unlocked;
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.setAttribute('aria-label', unlocked ? `${selected ? '当前主菜 ' : '选择主菜 '}${dishes[i]}：${DISH_ROLES[i]}，${starterTraits[i]}` : `${dishes[i]}未解锁：${WEAPON_UNLOCK_HINTS[i]}`);
      const fresh = unlocked && freshUnlockedWeapons.has(i) ? '<span class="starter-new">新</span>' : '';
      btn.innerHTML = `${selected ? '<span class="starter-card-tag">当前</span>' : ''}<span class="starter-card-ico"><img src="${DISH_ICONS[i]}" alt="" />${fresh}</span><span class="starter-card-body"><span class="starter-card-name">${dishes[i]}</span><span class="starter-card-role">${unlocked ? DISH_ROLES[i] : WEAPON_UNLOCK_HINTS[i]}</span><span class="starter-card-trait">${unlocked ? starterTraits[i] : '尚未解锁'}</span></span>`;
      btn.onclick = () => {
        if (!unlocked) return;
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

  function renderChefPicker() {
    syncCharacterUnlocks(save);
    if (!isCharacterUnlocked(save, save.chef || 0)) save.chef = 0;
    const grid = $('chef-picker-grid');
    const openCount = CHARACTERS.filter((_, i) => isCharacterUnlocked(save, i)).length;
    $('chef-picker-count').textContent = `${openCount} 位可选`;
    grid.innerHTML = '';
    CHARACTERS.forEach((chef, i) => {
      const unlocked = isCharacterUnlocked(save, i);
      const selected = (save.chef || 0) === i;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `starter-card${selected ? ' on' : ''}${unlocked ? '' : ' locked'}`;
      btn.disabled = !unlocked;
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.setAttribute('aria-label', unlocked ? `${selected ? '当前摊主 ' : '选择摊主 '}${chef.name}：${chef.blurb}` : `${chef.name}未解锁：${chef.unlock}`);
      btn.innerHTML = `${selected ? '<span class="starter-card-tag">当前</span>' : ''}<span class="starter-card-ico"><img class="chef-portrait" src="${CHEF_ICONS[i]}" alt="" /></span><span class="starter-card-body"><span class="starter-card-name">${chef.name}</span><span class="starter-card-role">${unlocked ? `${chef.title} · ${chef.active}` : chef.unlock}</span><span class="starter-card-trait">${unlocked ? chef.blurb : '尚未解锁'}</span></span>`;
      btn.onclick = () => {
        if (!unlocked) return;
        sound.play('ui_tap');
        save.chef = i;
        persistSave(save);
        refreshMenu();
        closeChefPicker(true);
        $('btn-chef-pick').focus({ preventScroll: true });
      };
      grid.appendChild(btn);
    });
  }

  function openChefPicker() {
    sound.play('ui_tap');
    renderChefPicker();
    chefOverlay.classList.remove('hidden');
    const current = chefOverlay.querySelector<HTMLButtonElement>('.starter-card.on') ?? chefOverlay.querySelector<HTMLButtonElement>('.starter-card:not(.locked)');
    current?.focus({ preventScroll: true });
  }

  function closeChefPicker(silent = false) {
    if (!silent) sound.play('ui_tap');
    chefOverlay.classList.add('hidden');
  }

  function openStarterPicker() {
    sound.play('ui_tap');
    renderStarterPicker();
    starterOverlay.classList.remove('hidden');
    const current = starterOverlay.querySelector<HTMLButtonElement>('.starter-card.on') ?? starterOverlay.querySelector<HTMLButtonElement>('.starter-card:not(.locked)');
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
          <div class="shop-title-row">${ico(MOD_ICONS[i] || UI_ICONS.fire, 'ico-md')}<span class="shop-name">${mods[i]}</span><span class="shop-lv">Lv.${lv}/${MAX_MOD_LEVEL}</span></div>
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
    renderPrepBans();
  }

  function renderPrepBans() {
    const box = $('prep-ban');
    const open = prepBansOpen(save);
    const bans = save.bans || [];
    if (!open) {
      box.innerHTML = `<div class="prep-ban-title">备菜台禁选</div><div class="prep-ban-note">首次通关任意难度后，可以禁选 2 道主菜或调料，它们不再出现在升级三选一里。</div>`;
      return;
    }
    const chips: { id: number; name: string }[] = [];
    for (let i = 0; i < WEAPON_COUNT; i++) if (isWeaponUnlocked(save, i)) chips.push({ id: i, name: dishes[i] });
    for (let i = 0; i < WEAPON_COUNT; i++) chips.push({ id: 8 + i, name: spices[i] });
    for (let i = 0; i < advancedSpices.length; i++) {
      if (isAdvancedSpiceUnlocked(save, i)) chips.push({ id: 60 + i, name: advancedSpices[i] });
    }
    const buttons = chips
      .map((chip) => {
        const on = bans.includes(chip.id);
        return `<button class="prep-chip${on ? ' on' : ''}" type="button" data-ban="${chip.id}">${on ? '已禁 ' : ''}${chip.name}</button>`;
      })
      .join('');
    box.innerHTML = `<div class="prep-ban-title">备菜台禁选 ${bans.length}/2</div><div class="prep-ban-note">点一下禁选，再点一次收回。至少留一道主菜。</div><div class="prep-ban-grid">${buttons}</div>`;
    box.querySelectorAll<HTMLButtonElement>('[data-ban]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.dataset.ban);
        const next = [...(save.bans || [])];
        const at = next.indexOf(id);
        if (at >= 0) next.splice(at, 1);
        else if (next.length >= 2) {
          showToast('两个禁选槽都满了');
          return;
        } else if (id < WEAPON_COUNT) {
          const openWeapons = chips.filter((chip) => chip.id < WEAPON_COUNT).length;
          const bannedWeapons = next.filter((ban) => ban < WEAPON_COUNT).length;
          if (bannedWeapons + 1 >= openWeapons) {
            showToast('至少留一道主菜');
            return;
          }
          next.push(id);
        } else next.push(id);
        save.bans = next;
        persistSave(save);
        sound.play('ui_tap');
        renderPrepBans();
      };
    });
  }

  function renderBook() {
    const stampGrid = $('stamp-grid');
    stampGrid.innerHTML = CHARACTERS.map((chef, index) => {
      const got = (save.stamps || []).includes(stampId(index));
      return `<div class="stamp-seal${got ? ' on' : ''}"><span class="stamp-mark">${chef.mark}</span><span class="stamp-name">${got ? `${chef.name} · 已真香` : chef.name}</span></div>`;
    }).join('');
    const unlocked = save.book.filter(Boolean).length;
    const bookPct = Number((unlocked * 1.5).toFixed(1));
    $('book-progress').textContent = `${unlocked} / ${WEAPON_COUNT} · +${bookPct}% 投喂`;
    const list = $('book-list');
    list.innerHTML = '';
    for (let i = 0; i < WEAPON_COUNT; i++) {
      const has = save.book[i];
      const weaponOpen = isWeaponUnlocked(save, i);
      const item = document.createElement('div');
      item.className = `book-item${has ? '' : ' locked'}`;
      if (has) {
        // 已点亮：三段配方各自成行，图标与文字不会挤压换行；效果与描述分层呈现
        const recipeHtml = `
          <div class="book-recipe-grid">
            <span class="book-ing">${ico(DISH_ICONS[i], 'ico-sm')}<span>${dishes[i]} Lv.${MAX_WEAPON_LV}</span></span>
            <span class="book-ing">${ico(SPICE_ICONS[i], 'ico-sm')}<span>${spices[i]}</span></span>
            <span class="book-ing">${ico(ADV_SPICE_ICONS[i], 'ico-sm')}<span>${advancedSpices[i]}（同味/2件羁绊可替代）</span></span>
          </div>`;
        item.innerHTML = `
          <div class="book-head">
            <span class="book-name">${ico(DISH_ICONS[i], 'ico-md')} ${packageNames[i]}</span>
            <span class="book-status lit">已点亮 +1.5%</span>
          </div>
          ${recipeHtml}
          <div class="book-effect">${packageEffects[i]}</div>
          <div class="book-lore">${lore[i]}</div>
        `;
      } else {
        // 未点亮：一行状态 + 一个锁图标的解锁条件；不再重复显示锁图标与配方，避免杂乱
        const unlockExtra = i === 6 ? `（${Math.min(200, save.totalFed)}/200）` : '';
        const reason = weaponOpen
          ? '组合主菜与调料即可点亮套餐'
          : `主菜解锁：${WEAPON_UNLOCK_HINTS[i]}${unlockExtra}`;
        item.innerHTML = `
          <div class="book-head">
            <span class="book-name">${packageNames[i]}</span>
            <span class="book-status">未点亮 +1.5%</span>
          </div>
          <div class="book-unlock-pill">${ico(UI_ICONS.lock, 'ico-xs')}<span>${reason}</span></div>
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
      difficultyIdx,
      save.chef || 0
    );
    game.height = viewH;
    // 小红书小工具暂未接入激励广告：不提供广告额外刷新与免费复活，避免“免费次数”误导玩家
    if (platform.isXhsMiniTool() || platform.rewardMode('revive') === 'unavailable') {
      game.adRerollsLeft = 0;
      game.revivesLeft = 0;
    } else {
      game.enableRevivePrompt = true;
    }
    paused = false;
    lastChoicesKey = '';
    lastSlotKey = '';
    lastBuffStructKey = '';
    lastComboKey = '';
    lastXpScale = -1;
    lastHpScale = -1;
    lastHeatScale = -1;
    lastBossScale = -1;
    lastDashOffset = '';
    buffTextNodes.clear();
    choiceUnlockAt = 0;
    receiptShown = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
    victoryFxAccum = 0;
    victoryPopIdx = 0;
    movedInRun = false;
    dashedInRun = false;
    hintDismissed = false;
    dashGesture.cancel();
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
    chefOverlay.classList.add('hidden');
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
    // 局内保持屏幕常亮，防止真机自动熄屏打断游戏
    void platform.xhsKeepScreenOn(true);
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
    void platform.xhsKeepScreenOn(false);
    game = null;
    paused = false;
    victoryPhase = 'idle';
    victoryTimer = 0;
    keys.clear();
    dashGesture.cancel();
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    chefOverlay.classList.add('hidden');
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

  function openReceiptPreview() {
    const built = buildReceiptDataUrl(game, save);
    if (!built) return;
    lastReceiptDataUrl = built.dataUrl;
    lastReceiptName = built.filename;
    const img = $('receipt-preview-img') as HTMLImageElement;
    img.src = built.dataUrl;
    const onXhs = platform.isXhsMiniTool();
    const isTouch = inputMode === 'touch' || onXhs;
    $('receipt-preview-tip').textContent = onXhs
      ? '把战绩分享给好友，或保存到相册'
      : isTouch
        ? '长按下方小票保存到相册'
        : '右键小票或点击下载保存图片';
    // 小红书容器：用官方分享/发笔记/存相册能力；桌面/普通浏览器保留下载
    $('receipt-share-actions').classList.toggle('hidden', !onXhs);
    $('btn-download-receipt').classList.toggle('hidden', isTouch);
    $('receipt-preview-actions').classList.toggle('hidden', onXhs);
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
  function escHtml(s: string): string {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  }
  function rankRow(idx: number, name: string, sub: string, main: string, side: string, badge = ''): string {
    const rankCls = idx === 0 ? ' top1' : idx === 1 ? ' top2' : idx === 2 ? ' top3' : '';
    return `
      <div class="rank-item">
        <div class="rank-left">
          <span class="rank-idx${rankCls}">${idx + 1}</span>
          <div class="rank-meta">
            <div class="rank-title-row"><span class="rank-title">${escHtml(name)}</span>${badge}</div>
            <div class="rank-sub">${escHtml(sub)}</div>
          </div>
        </div>
        <div class="rank-right">
          <div class="rank-fed">${escHtml(main)}</div>
          <div class="rank-coins">${escHtml(side)}</div>
        </div>
      </div>`;
  }
  function renderLocalRank(listEl: HTMLElement) {
    const records = platform.loadLocalRank();

    if (!records.length) {
      listEl.innerHTML = `<div style="text-align:center;color:var(--ink-muted);font-size:14px;padding:24px 0">还没有营业记录，快出摊抢占夜市榜首！</div>`;
      return;
    }
    listEl.innerHTML =
      records
        .map((r, idx) => {
          const grade = `<span class="rank-grade">${escHtml(r.grade)}</span>`;
          return rankRow(idx, r.title, DIFFICULTIES[r.difficulty]?.name ?? '夜市试营业', `喂饱 ${r.fed} 人`, `${r.coins} 金币`, grade);
        })
        .join('');
  }
  async function renderRank() {
    const list = $('rank-list');
    // 小红书小工具：优先展示平台排行榜（昵称由平台返回，本工具不采集/存储用户资料）
    if (platform.isXhsMiniTool()) {
      list.innerHTML = '<div style="text-align:center;color:var(--ink-muted);font-size:14px;padding:24px 0">正在加载夜市榜…</div>';
      const [board, mine] = await Promise.all([platform.loadXhsRank(), platform.loadMyXhsRank()]);
      if (board && board.length) {
        let html = '<div class="book-banner">小红书夜市销冠榜 · 数据来自平台</div>';
        html += board
          .map((e, idx) =>
            rankRow(idx, e.nickname || `夜市食客${e.rank}`, '平台榜单', `喂饱 ${Math.floor(e.score / 1000)} 人`, `积分 ${e.score}`),
          )
          .join('');
        if (mine && mine.status !== 'NOT_PARTICIPATING') {
          const mineText =
            mine.status === 'EXACT'
              ? `你的名次：第 ${mine.rank} 名`
              : mine.status === 'OVER_LIMIT'
                ? '你的名次：500+'
                : mine.status === 'NO_SCORE'
                  ? '你已参与，本期暂无成绩'
                  : '你还未上榜';
          html += `<div class="book-banner" style="margin-top:12px">${escHtml(mineText)}</div>`;
        }
        list.innerHTML = html;
        return;
      }
      // 未授权/未就绪/空榜：降级本机榜并提示
      renderLocalRank(list);
      list.insertAdjacentHTML(
        'afterbegin',
        '<div class="book-banner">平台榜暂不可用，展示本机历史记录 · 可在创作中心开启头像昵称授权后查看全榜</div>',
      );
      return;
    }
    renderLocalRank(list);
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

  const openAgeTip = () => {
    sound.play('ui_tap');
    ageOverlay.classList.remove('hidden');
  };
  $('btn-age-tip').onclick = openAgeTip;
  $('btn-age-badge').onclick = openAgeTip;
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
    platform.requestReward('revive', () => {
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
    platform.requestReward('double_coins', () => {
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
      platform.shareResult(`我在《${GAME_TITLE}》荣获「${game.title}」(${game.grade})，一局喂饱 ${game.fed} 人！`);
    }
    if (inputMode === 'keyboard' && !platform.isWechat()) {
      const built = buildReceiptDataUrl(game, save);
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
  // 小红书官方能力：分享战绩图 / 发笔记晒单 / 存相册 / 分享小工具卡片
  $('btn-share-receipt').onclick = async () => {
    sound.play('ui_tap');
    const ok = await platform.xhsShareImage(lastReceiptDataUrl);
    showToast(ok ? '已拉起分享' : '当前环境暂不支持分享');
  };
  $('btn-post-note').onclick = async () => {
    sound.play('ui_tap');
    const runChef = game ? CHARACTERS[game.characterId] || CHARACTERS[0] : CHARACTERS[0];
    const title = `${GAME_TITLE}·${game?.grade || 'S'} 级战绩`;
    const content = `我在《${GAME_TITLE}》用${runChef.name}喂饱 ${game?.fed || 0} 位食客，营业额 ${game?.coins || 0} 金币！来试试你能冲到第几名～`;
    const ok = await platform.xhsPostNote(title, content, lastReceiptDataUrl);
    showToast(ok ? '已打开笔记发布页' : '当前环境暂不支持发笔记');
  };
  $('btn-save-album').onclick = () => {
    sound.play('ui_tap');
    // 相册写入必须在用户手势回调中直接发起（容器安全检测 JS-MEDIA-001）
    const xhs = (window as unknown as { xhs?: { miniTool?: { saveImageToPhotosAlbum?: (o: { filePath: string }) => Promise<unknown> } } }).xhs;
    const api = xhs?.miniTool?.saveImageToPhotosAlbum;
    if (!api || !lastReceiptDataUrl) {
      showToast('保存失败，可在设置中允许相册权限');
      return;
    }
    try {
      Promise.resolve(api({ filePath: lastReceiptDataUrl }))
        .then(() => showToast('已保存到相册'))
        .catch(() => showToast('保存失败，可在设置中允许相册权限'));
    } catch {
      showToast('保存失败，可在设置中允许相册权限');
    }
  };
  $('btn-share-app').onclick = async () => {
    sound.play('ui_tap');
    const ok = await platform.xhsShareCard();
    showToast(ok ? '已拉起分享' : '当前环境暂不支持分享');
  };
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
  $('btn-chef-pick').onclick = openChefPicker;
  $('btn-close-chef').onclick = () => closeChefPicker();
  $('btn-close-chef-x').onclick = () => closeChefPicker();
  chefOverlay.addEventListener('click', (e) => {
    if (e.target === chefOverlay) closeChefPicker();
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
    else if (!chefOverlay.classList.contains('hidden')) closeChefPicker();
    else if (!starterOverlay.classList.contains('hidden')) closeStarterPicker();
    else if (!ageOverlay.classList.contains('hidden')) closeAge();
    else if (!rankOverlay.classList.contains('hidden')) closeRank();
    else if (!shopOverlay.classList.contains('hidden')) closeShop();
    else if (!bookOverlay.classList.contains('hidden')) closeBook();
    else if (paused) closePause();
  });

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
      if (game.hexPromotedThisReroll) {
        const tierLabel = game.hexTier === 'prism' ? '三棱彩' : '三黄金';
        showToast(`鸿运升阶！本轮绝活升至${tierLabel}！`);
      }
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
      platform.requestReward('reroll', () => {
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

  function triggerDash(aim?: { x: number; y: number }) {
    if (!game || paused || game.result || game.choices.length || game.pendingRevive) return;
    let ix = joy.active ? joy.dx : 0;
    let iy = joy.active ? joy.dy : 0;
    if (keys.has('w') || keys.has('arrowup')) iy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iy += 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (game.dash(aim?.x ?? ix, aim?.y ?? iy)) {
      dashedInRun = true;
      // 颠勺成功给一次轻量触感反馈（用户主动、低频）
      platform.xhsHaptic('light');
    }
  }

  const swipeButton = $('btn-swipe-dash');
  function syncSwipe() {
    swipeButton.textContent = '快划冲刺 · ' + (prefs.swipeDash ? '已开' : '已关');
    swipeButton.setAttribute('aria-pressed', String(!!prefs.swipeDash));
  }
  swipeButton.onclick = () => {
    prefs.swipeDash = !prefs.swipeDash;
    persistPrefs(prefs);
    syncSwipe();
  };
  syncSwipe();

  dashBtnEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.pointerType === 'touch') setInputMode('touch');
    sound.unlock();
    if (game && !paused && !game.dashCd && !game.choices.length && !game.result && !game.pendingRevive &&
        dashGesture.begin(e.pointerId, stagePoint(e))) dashBtnEl.setPointerCapture(e.pointerId);
  });
  dashBtnEl.addEventListener('pointermove', e => dashGesture.move(e.pointerId, stagePoint(e)));
  dashBtnEl.addEventListener('pointerup', e => dashGesture.release(e.pointerId, stagePoint(e), triggerDash));
  dashBtnEl.addEventListener('pointercancel', e => dashGesture.cancel(e.pointerId));
  dashBtnEl.addEventListener('lostpointercapture', e => dashGesture.cancel(e.pointerId));

  window.addEventListener('keydown', (e) => {
    if (updatesVisible()) return;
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
        chefOverlay.classList.contains('hidden') &&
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
      } else if (!chefOverlay.classList.contains('hidden')) {
        closeChefPicker();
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
    if (joy.active) return;
    const pt = stagePoint(e);
    if (prefs.swipeDash && !game.dashCd) dashGesture.startSwipe(e.pointerId, pt, Date.now());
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
    if (e.type === 'pointerup') dashGesture.endSwipe(e.pointerId, stagePoint(e), Date.now(), triggerDash);
    else dashGesture.cancel(e.pointerId);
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
    }
    for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) {
      if (g.passives[i] > 0) eqP.push({ i, lv: g.passives[i] });
    }
    target.innerHTML = '';
    const appendCell = (kind: 'w' | 'p', id: number, lv: number) => {
      const isEvo = kind === 'w' && lv === 6;
      const cell = document.createElement(interactive ? 'button' : 'div');
      if (interactive) (cell as HTMLButtonElement).type = 'button';
      cell.className = `equip-cell${kind === 'p' ? ' spice' : ''}${isEvo ? ' evo' : ''}`;
      const name = kind === 'w' ? (isEvo ? packageNames[id] : dishes[id]) : spiceLabel(id);
      const branch = kind === 'w' ? recipeLabel(g, id) : '';
      const branchTxt = branch ? ` · 秘方：${branch}` : '';
      const goldenTxt = kind === 'w' && g.golden[id] ? ' · 黄金配方(+10%伤 -8%冷却)' : '';
      const detail =
        kind === 'w'
          ? (isEvo ? packageEffects[id] : DISH_ROLES[id]) + branchTxt + goldenTxt
          : id < WEAPON_COUNT
            ? spiceTotalEffect(id, lv)
            : advancedSpiceTotal(id - WEAPON_COUNT, lv);
      cell.title = `${name} · ${detail}`;
      cell.innerHTML = `${ico(kind === 'w' ? DISH_ICONS[id] : spiceIcon(id), kind === 'w' ? 'ico-sm' : 'ico-xs')}<span class="equip-lv">${isEvo ? '满' : lv}</span>`;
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
      for (let k = eqW.length; k < g.weaponSlotMax; k++) {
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

  function setBarScale(el: HTMLElement, prev: number, ratio: number): number {
    const q = Math.round(Math.max(0, Math.min(1, ratio)) * 250) / 250;
    if (q !== prev) el.style.transform = `scaleX(${q})`;
    return q;
  }

  function updateHud() {
    if (!game) return;
    if (game.boss && game.boss.life > 0) {
      hudClock.classList.add('boss-time');
      setText(hudClockTxt, `决战 ${formatDuration(game.overtime)}`);
    } else {
      hudClock.classList.remove('boss-time');
      const remain = Math.max(0, BOSS_SPAWN_TIME - game.time);
      setText(hudClockTxt, formatDuration(remain));
    }
    // 高频更新数值只改缓存后的文本节点与 GPU transform，彻底避免 Layout 重排与 innerHTML 重建
    setText(hudFed, `${game.fed}`);
    setText(hudCoins, `${game.coins}`);
    setText(txtLv, `Lv.${game.level}`);

    const xpRatio = Math.max(0, Math.min(1, game.xp / game.need));
    lastXpScale = setBarScale(barXp, lastXpScale, xpRatio);
    xpStrip.classList.toggle('near', xpRatio >= 0.8);

    const hpRatio = Math.max(0, Math.min(1, game.hp / game.max));
    lastHpScale = setBarScale(barHp, lastHpScale, hpRatio);
    const shieldTxt = game.shield > 0 ? ` +盾${Math.ceil(game.shield)}` : '';
    setText(txtHp, `耐心 ${Math.ceil(game.hp)}/${game.max}${shieldTxt}`);

    const heatRatio = game.fever > 0 ? Math.min(1, game.fever / 8) : Math.min(1, game.heat / game.heatThreshold);
    lastHeatScale = setBarScale(barHeat, lastHeatScale, heatRatio);
    setText(txtHeat, game.fever > 0 ? `锅气爆发 ${game.fever.toFixed(1)}s` : `锅气 ${Math.floor(heatRatio * 100)}%`);

    if (game.boss && game.boss.life > 0) {
      bossWrap.classList.remove('hidden');
      const fedRatio = Math.max(0, Math.min(1, 1 - game.boss.hp / Math.max(1, game.boss.maxHp)));
      lastBossScale = setBarScale(barBoss, lastBossScale, fedRatio);
      const phaseTag = game.bossPhase === 2 ? '二阶段嘴硬' : '一阶段挑刺';
      setText(txtBoss, `500万粉博主 (${phaseTag}) · 喂服 ${Math.floor(fedRatio * 100)}%`);
    } else {
      bossWrap.classList.add('hidden');
    }

    // 仅渲染已装备槽位，且变化时才更新 DOM（支持轻触看详情、再点收回）
    const slotKey = `${game.weapons.join(',')}|${game.passives.join(',')}|${game.hasHex(99)}`;
    if (slotKey !== lastSlotKey) {
      lastSlotKey = slotKey;
      renderLoadoutIcons(hudSlots, game, true, false);
    }

    // 极简羁绊徽章（仅激活 2/3 件套时展示）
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
      hudSyn.innerHTML = synHtml;
    }

    // 随身增益倒计时与黄金档实时条：仅在生效列表增删时重建胶囊，倒计时数字走 textContent 原地刷新（零每秒 10 次 innerHTML 重建）
    const activeBuffs: { key: string; golden?: boolean; icon: string; label: string }[] = [];
    if (game.goldenHour) {
      const gRem = Math.max(1, Math.ceil(200 - game.time));
      activeBuffs.push({ key: 'golden', golden: true, icon: UI_ICONS.fire, label: `黄金档 ${gRem}s` });
    }
    for (const b of BUFF_DROPS) {
      if (b.duration <= 0) continue;
      const rem = game.effects.remain[b.index] || 0;
      if (rem > 0.05) {
        const shortName =
          b.id === 'buff_chili_oil'
            ? '红油'
            : b.id === 'buff_plum_juice'
              ? '免控'
              : b.id === 'buff_spice_pack'
                ? '爆香'
                : '金钟';
        activeBuffs.push({ key: b.id, icon: BUFF_ICONS[b.id], label: `${shortName} ${rem.toFixed(1)}s` });
      }
    }
    let buffStructKey = '';
    for (let i = 0; i < activeBuffs.length; i++) buffStructKey += `${activeBuffs[i].key},`;
    if (buffStructKey !== lastBuffStructKey) {
      lastBuffStructKey = buffStructKey;
      buffTextNodes.clear();
      if (!activeBuffs.length) {
        hudBuffs.textContent = '';
        hudBuffs.classList.add('hidden');
      } else {
        let html = '';
        for (const item of activeBuffs) {
          html += item.golden
            ? `<span class="buff-pill golden" data-bk="${item.key}">${ico(item.icon, 'ico-xs')}<span class="buff-txt"></span></span>`
            : `<span class="buff-pill" data-bk="${item.key}"><img src="${item.icon}" alt="" /><span class="buff-txt"></span></span>`;
        }
        hudBuffs.innerHTML = html;
        hudBuffs.classList.remove('hidden');
        hudBuffs.querySelectorAll<HTMLElement>('[data-bk]').forEach((el) => {
          const bk = el.dataset.bk;
          const txt = el.querySelector<HTMLElement>('.buff-txt');
          if (bk && txt) buffTextNodes.set(bk, txt);
        });
      }
    }
    for (const item of activeBuffs) {
      const node = buffTextNodes.get(item.key);
      if (node) setText(node, item.label);
    }

    // 角色专属主动技按钮与环形冷却进度环
    setText(dashNameEl, CHEF_ACTIVE_SHORT[game.characterId] || '颠勺');
    const ringLen = 245.04;
    if (game.dashCd > 0) {
      dashBtnEl.classList.add('cooling');
      dashBtnEl.classList.remove('perfect-ready');
      setText(dashSubEl, `${game.dashCd.toFixed(1)}s`);
      const ratio = Math.max(0, Math.min(1, game.dashCd / Math.max(0.1, game.dashMaxCd)));
      const off = (ringLen * ratio).toFixed(1);
      if (off !== lastDashOffset) {
        lastDashOffset = off;
        ringFgEl.setAttribute('stroke-dashoffset', off);
      }
    } else if (game.canPerfectDash) {
      dashBtnEl.classList.remove('cooling');
      dashBtnEl.classList.add('perfect-ready');
      setText(dashSubEl, '完美!');
      if (lastDashOffset !== '0') {
        lastDashOffset = '0';
        ringFgEl.setAttribute('stroke-dashoffset', '0');
      }
    } else {
      dashBtnEl.classList.remove('cooling');
      dashBtnEl.classList.remove('perfect-ready');
      setText(dashSubEl, inputMode === 'keyboard' ? '空格' : '就绪');
      if (lastDashOffset !== '0') {
        lastDashOffset = '0';
        ringFgEl.setAttribute('stroke-dashoffset', '0');
      }
    }

    // 开局单条顺序引导（触屏）：先滑动走位，再指向右下角颠勺冲刺；完成或 6 秒后自动淡出
    if (inputMode === 'touch' && !game.choices.length && !game.result) {
      if (dashedInRun || game.time > 6 || hintDismissed) {
        hintDismissed = true;
        touchGuideEl.classList.add('fade-out');
      } else {
        touchGuideEl.classList.remove('hidden', 'fade-out');
        if (movedInRun) {
          touchGuideEl.classList.add('step-dash');
          setText(guideLabelEl, '拖动技能瞄准，松手冲刺');
        } else {
          touchGuideEl.classList.remove('step-dash');
          setText(guideLabelEl, '滑动屏幕移动摊车');
        }
      }
    } else {
      touchGuideEl.classList.add('hidden');
    }

    // 键盘端底部操作提示在上手后自动淡出，把底部视野还给战场
    if (inputMode === 'keyboard' && !hintDismissed && ((movedInRun && dashedInRun) || (movedInRun && game.time > 5) || game.time > 9)) {
      hintDismissed = true;
      hudHintEl.classList.add('fade-out');
    }

    const comboKey = game.combo >= 3 ? `${game.combo}|${game.comboTier}` : '';
    if (comboKey !== lastComboKey) {
      lastComboKey = comboKey;
      hudComboEl.classList.remove('t2', 't3');
      if (game.combo >= 3) {
        const tier = game.comboTier;
        if (tier === 2) hudComboEl.classList.add('t2');
        else if (tier === 3) hudComboEl.classList.add('t3');
        hudComboEl.textContent = tier === 3 ? `${game.combo} 连喂 · 巅峰！` : `${game.combo} 连喂！`;
        hudComboEl.classList.remove('hidden');
      } else {
        hudComboEl.classList.add('hidden');
      }
    }

    // 顶部固定单一消息位：博主挑衅 > 经营播报 > Boss 二阶段弹幕，同一时刻只显示一条
    let noticeText = '';
    if (game.messageTime > 0 && game.notice) {
      noticeText = game.notice;
    } else if (game.goldenHour) {
      noticeText = `夜市黄金档 · 经验×1.35 增益×1.5 · 剩 ${Math.max(1, Math.ceil(200 - game.time))}s`;
    } else if (game.rush > 0) {
      noticeText = `夜宵高峰 · 剩 ${Math.ceil(game.rush)}s`;
    }
    if (game.tauntTime > 0 && game.tauntBanner) {
      setText(rivalTextEl, game.tauntBanner);
      rivalBannerEl.classList.remove('hidden');
      hudNoticeEl.classList.add('hidden');
      bossDanmakuEl.classList.add('hidden');
      lastDanmakuIdx = -1;
    } else {
      rivalBannerEl.classList.add('hidden');
      if (noticeText) {
        setText(hudNoticeEl, noticeText);
        hudNoticeEl.classList.remove('hidden');
        bossDanmakuEl.classList.add('hidden');
        lastDanmakuIdx = -1;
      } else {
        hudNoticeEl.classList.add('hidden');
        if (game.boss && game.boss.life > 0 && game.bossPhase === 2) {
          bossDanmakuEl.classList.remove('hidden');
          const idx = Math.floor(game.overtime * 0.45) % BOSS_DANMAKU.length;
          if (idx !== lastDanmakuIdx) {
            lastDanmakuIdx = idx;
            danmakuItemEl.textContent = BOSS_DANMAKU[idx];
          }
          const shiftPct = ((game.overtime * 42) % 130) - 20;
          danmakuItemEl.style.transform = `translate3d(${(-shiftPct).toFixed(1)}%, -50%, 0)`;
        } else {
          bossDanmakuEl.classList.add('hidden');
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
        const hasBranchChoice = game.choices.some((c) => c >= BRANCH_BASE && c < BRANCH_BASE + WEAPON_COUNT * 2);
        const hexTitle =
          game.hexTier === 'prism' ? '三棱彩绝活' : game.hexTier === 'gold' ? '三黄金拿手' : '三白银巧手';
        $('level-title').textContent = game.hexRound
          ? hexTitle
          : game.freeDishRound
            ? '多加一口灶 · 免费添菜'
            : game.chest
              ? '大胃王赏菜'
              : hasBranchChoice
                ? '秘方二选一'
                : '添菜上新';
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
          const rLabel = rMode === 'ad' ? '看短片再换' : '再换一批';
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
      const goLabel = mode === 'ad' ? '看短片 · 免费续摊' : '再添一把火 · 免费续摊';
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
      void platform.xhsKeepScreenOn(false);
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

      const runChef = CHARACTERS[game.characterId] || CHARACTERS[0];
      $('rc-heading').textContent = receiptHeading(game.result);
      $('rc-grade').textContent = game.grade;
      $('rc-diff').textContent = `${game.diffCfg.name} (${game.diffCfg.badge})`;
      $('rc-chef').textContent = `${runChef.name} · ${runChef.title}`;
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
      for (let i = 0; i < WEAPON_COUNT + advancedSpices.length; i++) {
        const lv = game.passives[i];
        if (!lv) continue;
        const chip = document.createElement('span');
        chip.className = 'r-dish-chip';
        chip.innerHTML = `${ico(spiceIcon(i), 'ico-xs')} ${spiceLabel(i)} Lv.${lv}`;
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
          : '回头客加赏 · 本局金币 ×2';
      $('btn-double-coins').innerHTML = `${ico(UI_ICONS.coin, 'ico-sm')} ${dblLabel}`;
      $('btn-double-coins').classList.toggle('hidden', dblMode === 'unavailable' || game.coins <= 0 || game.doubleClaimed);
      $('btn-upgrade-receipt').classList.toggle('hidden', !hasAffordableUpgrade());

      const allBook = save.book.every(Boolean);
      $('rc-foot').textContent = game.hookLine || (allBook ? '全图鉴认证金印 · 感谢光临' : '感谢光临 · 欢迎明天继续来吃');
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

    ctx.save();
    ctx.translate(cx, cy);
    ctx.translate(-camX, -camY);

    // 当前视口世界坐标边界：所有场景实体先剔除屏外对象，后期高密度战斗可省下大量不可见绘制
    const visL = camX - VIEW_W / 2;
    const visR = camX + VIEW_W / 2;
    const visT = camY - viewH / 2;
    const visB = camY + viewH / 2;

    // 0. 杭州西湖湖滨亲水广场大地图（预暗化离屏缓存，省掉每帧整屏百万像素 alpha 混合 fillRect）
    const mapSrc: CanvasImageSource | null =
      plazaBaked ?? (plazaMap.complete && plazaMap.naturalWidth > 0 ? plazaMap : null);
    if (mapSrc) {
      const bx0 = Math.max(-mapHalfW, visL - 80);
      const bx1 = Math.min(mapHalfW, visR + 80);
      const by0 = Math.max(-mapHalfH, visT - 80);
      const by1 = Math.min(mapHalfH, visB + 80);
      const iw = plazaBaked ? plazaBaked.width : plazaMap.naturalWidth;
      const ih = plazaBaked ? plazaBaked.height : plazaMap.naturalHeight;
      const sw = ((bx1 - bx0) / (mapHalfW * 2)) * iw;
      const sh = ((by1 - by0) / (mapHalfH * 2)) * ih;
      ctx.drawImage(
        mapSrc,
        ((bx0 + mapHalfW) / (mapHalfW * 2)) * iw,
        ((by0 + mapHalfH) / (mapHalfH * 2)) * ih,
        sw,
        sh,
        bx0,
        by0,
        bx1 - bx0,
        by1 - by0
      );
      if (!plazaBaked) {
        ctx.fillStyle = 'rgba(14, 10, 22, 0.24)';
        ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      }
      ctx.drawImage(warmGlowTex, game.player.x - 190, game.player.y - 190, 380, 380);
    }

    // 1.5 地面残留（全部走预烘焙水彩柔光贴图，告别硬描边圆圈）
    for (const hz of game.hazards) {
      if (hz.x < visL - 140 || hz.x > visR + 140 || hz.y < visT - 140 || hz.y > visB + 140) continue;
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.globalAlpha = Math.min(0.88, hz.life * 0.55);
      const tex =
        hz.kind === 'tofu'
          ? tofuGlowTex
          : hz.kind === 'chili'
            ? chiliPoolTex
            : hz.kind === 'sauce'
              ? saucePoolTex
              : hz.kind === 'tea'
                ? teaMistTex
                : sugarPoolTex;
      ctx.drawImage(tex, -hz.r, -hz.r, hz.r * 2, hz.r * 2);
      ctx.restore();
    }

    // 1.8 Boss 二阶段追踪强光聚光灯（柔和脉动聚光贴图，无硬描边）
    for (const sp of game.spotlights) {
      if (sp.x < visL - 100 || sp.x > visR + 100 || sp.y < visT - 100 || sp.y > visB + 100) continue;
      const spPulse = 1 + Math.sin(now * 0.012) * 0.04;
      const sr = sp.r * spPulse;
      ctx.drawImage(spotlightTex, sp.x - sr, sp.y - sr, sr * 2, sr * 2);
      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.drawImage(hotpotWarnTex, sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
      ctx.restore();
    }

    // 1.9 地面掉落：经验晶石和金币躺在石板上，回吸时带柔和彗星流光尾迹，增益自带地面柔和底座与浮星
    for (const q of game.loot.items) {
      if (q.life <= 0) continue;
      if (q.x < visL - 80 || q.x > visR + 80 || q.y < visT - 80 || q.y > visB + 80) continue;
      const pulling = q.wait === 1 && q.pullDelay <= 0 && (q.kind === 0 || q.kind === 1);
      if (pulling) {
        const dx = game.player.x - q.x;
        const dy = game.player.y - q.y;
        const len = Math.hypot(dx, dy) || 1;
        const tailLen = Math.min(44, 22 + len * 0.08);
        const tailH = q.kind === 1 ? 16 : q.power >= 8 ? 16 : 13;
        const trailTex = q.kind === 1 ? coinTrailTex : q.power >= 8 ? xpBigTrailTex : xpTrailTex;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.globalAlpha = 0.88;
        ctx.drawImage(trailTex, -tailLen, -tailH / 2, tailLen + 5, tailH);
        ctx.restore();
      }
      const bob = pulling ? 0 : Math.sin(now * 0.0065 + q.id) * 2.2;
      if (q.kind === 0 || q.kind === 1) {
        const big = q.power >= 8;
        const superXp = q.kind === 0 && q.power >= 22;
        const drawSz = superXp ? 40 : big ? 36 : 30;
        const tex =
          q.kind === 1
            ? big
              ? coinOrbBigTex
              : coinOrbTex
            : superXp
              ? xpOrbBigTex
              : big
                ? xpOrbMidTex
                : xpOrbTex;
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.beginPath();
        ctx.ellipse(q.x, q.y + (big ? 9 : 7), big ? 10.5 : 8, big ? 4 : 3.2, 0, 0, TAU);
        ctx.fill();
        ctx.drawImage(tex, q.x - drawSz / 2, q.y + bob - drawSz / 2, drawSz, drawSz);
        continue;
      }
      ctx.save();
      ctx.translate(q.x, q.y);
      if (q.kind === 2) {
        // 大胃王礼盒：柔和贴地金晕 + 轻浮呼吸
        const lift = Math.sin(now * 0.0055 + q.id) * 3.5;
        ctx.drawImage(buffAuraTex, -32, -26, 64, 64);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 13 - lift * 0.4, 4.5, 0, 0, TAU);
        ctx.fill();
        ctx.translate(0, -lift);
        ctx.fillStyle = '#ff9f1c';
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 2.5;
        drawRoundedRect(-14, -12, 28, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(-14, -2, 28, 4);
      } else if (q.kind === 3) {
        // 全屏吸金磁铁：柔和光晕底座 + 悬浮
        const lift = Math.sin(now * 0.006 + q.id) * 3;
        ctx.drawImage(buffAuraTex, -28, -24, 56, 56);
        ctx.translate(0, -lift);
        ctx.strokeStyle = '#ff4d4f';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 11, Math.PI, 0);
        ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-14, 0, 6, 8);
        ctx.fillRect(8, 0, 6, 8);
      } else if (q.kind === 5) {
        // 类幸存者风格稀有增益：贴地柔和暖金光晕 + 缓慢扩散涟漪 + 悬浮呼吸阴影 + 上升微星（完全去掉突兀竖光条）
        const phase = (now * 0.00075 + q.id * 0.37) % 1;
        const lift = 3 + Math.sin(now * 0.0052 + q.id) * 3.6;
        const auraR = 34 + Math.sin(now * 0.004 + q.id) * 3;
        ctx.drawImage(buffAuraTex, -auraR, -auraR + 4, auraR * 2, auraR * 2);
        ctx.save();
        ctx.globalAlpha = (1 - phase) * 0.55;
        const ripR = 16 + phase * 24;
        ctx.drawImage(buffRippleTex, -ripR, -ripR + 4, ripR * 2, ripR * 2);
        ctx.restore();
        // 接触阴影随悬浮高度呼吸微缩
        const shScale = Math.max(0.75, 1 - lift * 0.032);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 14 * shScale, 5 * shScale, 0, 0, TAU);
        ctx.fill();
        ctx.save();
        ctx.translate(0, -lift);
        ctx.scale(1.16, 1.16);
        const sp = buffSprites[q.label];
        drawBuffGlyph(ctx, q.label, sp && sp.complete && sp.naturalWidth > 0 ? sp : null);
        ctx.restore();
        // 2 颗缓慢升腾的暖金微星
        for (let m = 0; m < 2; m++) {
          const mp = (now * 0.00095 + q.id * 0.29 + m * 0.5) % 1;
          const mx = (m === 0 ? -1 : 1) * (10 + Math.sin(mp * TAU + q.id) * 4);
          const my = 4 - mp * 26;
          const ms = 5.5 + (1 - mp) * 4.5;
          ctx.save();
          ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.85;
          ctx.drawImage(softSparkGoldTex, mx - ms, my - ms, ms * 2, ms * 2);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 2. 牛油火锅（抛物线飞锅 + 柔和落点光斑 + 多层沸腾红油池）与臭豆腐香气波（kind === 6）与颠勺气浪（kind === 8）
    for (const q of game.shots.items) {
      if (q.x < visL - 200 || q.x > visR + 200 || q.y < visT - 200 || q.y > visB + 200) continue;
      if (q.kind === 2) {
        const isEvo = game.weapons[2] === 6;
        const flyDur = 0.36;
        if (q.age < flyDur) {
          // 飞行阶段：柔和红光落点光斑 + 高抛旋转手绘铜锅（告别虚线圈）
          const u = q.age / flyDur;
          const arcH = Math.sin(u * Math.PI) * 95;
          const warnR = q.r * (0.42 + 0.58 * u);
          ctx.save();
          ctx.globalAlpha = 0.45 + 0.45 * u;
          ctx.drawImage(hotpotWarnTex, q.tx - warnR, q.ty - warnR, warnR * 2, warnR * 2);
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
        // 落地沸腾池：区分红油灼烧池与鸳鸯白汤减速池（用双层柔光热浪与晶莹气泡替代虚线和空心细圆）
        const isWhiteBroth = q.mark === 1;
        const fade = Math.min(1, q.life / 0.45);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(q.x, q.y);
        const pulseScale = 1 + Math.sin(q.age * 5.5 + q.id) * 0.03;
        const pr = q.r * pulseScale;
        ctx.drawImage(isWhiteBroth ? whiteBrothPoolTex : isEvo ? hotpotPoolEvoTex : hotpotPoolTex, -pr, -pr, pr * 2, pr * 2);
        // 柔和边缘热浪呼吸环
        ctx.save();
        ctx.globalAlpha = fade * (isEvo ? 0.52 : 0.34);
        ctx.drawImage(isWhiteBroth ? teaMistTex : dashWaveTex, -pr * 0.98, -pr * 0.98, pr * 1.96, pr * 1.96);
        ctx.restore();

        // 翻滚晶莹油泡（柔光实体气泡 + 高光点，告别空心细圆线）
        for (let b = 0; b < 5; b++) {
          const phase = (q.age * 1.55 + b * 0.37) % 1;
          const ang = b * 1.25 + q.id;
          const br = q.r * (0.2 + 0.52 * ((b * 0.29) % 1));
          const bx = Math.cos(ang) * br;
          const by = Math.sin(ang) * br;
          const bubR = 3.2 + Math.sin(phase * Math.PI) * 5.2;
          const ba = Math.sin(phase * Math.PI) * 0.72;
          ctx.fillStyle = isWhiteBroth
            ? `rgba(245, 252, 240, ${ba.toFixed(2)})`
            : `rgba(255, 198, 96, ${ba.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(bx, by, bubR, 0, TAU);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 253, 240, ${(ba * 0.95).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(bx - bubR * 0.3, by - bubR * 0.3, Math.max(1.2, bubR * 0.32), 0, TAU);
          ctx.fill();
        }
        if (hotpotSprite.complete && hotpotSprite.naturalWidth > 0) {
          ctx.globalAlpha = fade * 0.78;
          const bob = Math.sin(q.age * 9) * 2;
          ctx.drawImage(hotpotSprite, -22, -22 + bob, 44, 44);
        }
        ctx.restore();
      } else if (q.kind === 6) {
        // 臭豆腐螺蛳粉：双层柔光羽化香气波 + 边缘香气云团（告别粗虚线圆环）
        const isEvo = game.weapons[6] === 6;
        const progress = Math.min(1, q.age / 0.38);
        const curR = q.r * (0.25 + 0.75 * progress);
        const alpha = Math.max(0, 1 - progress * 0.88);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.globalAlpha = alpha;
        ctx.drawImage(isEvo ? aromaWaveEvoTex : aromaWaveTex, -curR, -curR, curR * 2, curR * 2);
        const innerR = curR * 0.84;
        ctx.globalAlpha = alpha * 0.65;
        ctx.drawImage(isEvo ? aromaWaveEvoTex : aromaWaveTex, -innerR, -innerR, innerR * 2, innerR * 2);
        // 6 团柔和飘散香气云团
        const puffTex = isEvo ? tofuGlowTex : teaMistTex;
        for (let p = 0; p < 6; p++) {
          const ang = (TAU * p) / 6 + q.age * 2.2 + q.id;
          const px = Math.cos(ang) * curR * 0.86;
          const py = Math.sin(ang) * curR * 0.86;
          const pr = 16 + progress * 14;
          ctx.globalAlpha = alpha * 0.52;
          ctx.drawImage(puffTex, px - pr, py - pr, pr * 2, pr * 2);
        }
        ctx.restore();
      } else if (q.kind === 8) {
        // 颠勺滑步起跳锅气柔光冲击波（告别单薄空心圈）
        const progress = Math.min(1, q.age / 0.28);
        const curR = q.r * (0.32 + 0.72 * progress);
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.drawImage(dashWaveTex, -curR, -curR, curR * 2, curR * 2);
        ctx.restore();
      }
    }

    // 4. 食客渲染（含预警光带、拍客闪光扇区、Q弹动画、饱腹进度条、吃饱开心离场；普通气泡限量+宽度缓存，零重复 measureText）
    let fedBubblesLeft = 5;
    let tauntBubblesLeft = 4;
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
        if (bubble && (e.kind >= 5 || fedBubblesLeft > 0)) {
          if (e.kind < 5) fedBubblesLeft--;
          const isLg = e.kind >= 5;
          const tw = getBubbleWidth(bubble, isLg);
          ctx.font = isLg ? 'bold 12px "PingFang SC", sans-serif' : 'bold 10.5px "PingFang SC", sans-serif';
          const bubbleY = -e.r * 1.2 - hop - 14 - Math.min(16, elapsed * 26);
          const floatFade = isLg ? 1 : Math.max(0, Math.min(1, (e.leave - (total - 0.52)) / 0.16));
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

      if (e.mark > 0 && e.leave <= 0) {
        ctx.save();
        ctx.strokeStyle = e.mark === 1 ? 'rgba(255, 214, 90, 0.9)' : e.mark === 2 ? '#e54d22' : e.mark === 3 ? '#ffd65a' : '#86efac';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 8, e.angle - 0.7, e.angle + 0.7);
        ctx.stroke();
        ctx.restore();
      }
      // 骑手/Boss 冲锋预警危险光带（柔和渐变通道 + 流动警示脉冲，告别粗虚线段）
      if ((e.kind === 4 || e.kind === 7) && e.wait > 0) {
        const laneW = e.kind === 7 ? 52 : 28;
        const laneLen = 420;
        const pulse = 0.72 + 0.28 * Math.sin(now * 0.022);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.angle);
        ctx.globalAlpha = pulse;
        ctx.drawImage(chargeLaneTex, 0, -laneW / 2, laneLen, laneW);
        // 2 枚沿冲锋方向流动的柔和警示光斑
        for (let m = 0; m < 2; m++) {
          const mp = (now * 0.0022 + m * 0.5) % 1;
          const mx = 24 + mp * (laneLen - 48);
          const mr = laneW * 0.34;
          ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.75;
          ctx.drawImage(hotpotWarnTex, mx - mr, -mr, mr * 2, mr * 2);
        }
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
      const kbTilt = Math.abs(e.kbx) + Math.abs(e.kby) > 70 ? Math.max(-0.26, Math.min(0.26, e.kbx * 0.00085)) : 0;
      const scaleX = 1 + (stepFrame === 0 ? -0.035 : 0.035) + sqWave * 0.3;
      const scaleY = 1 + (stepFrame === 0 ? 0.04 : -0.03) - sqWave * 0.24;
      ctx.save();
      ctx.translate(e.x, e.y);

      // 底部阴影随 2 帧步态呼吸微缩（不随角色倾角旋转）
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      const shadowScale = 1 - strideLift * 0.035;
      ctx.ellipse(0, e.r * 0.84, e.r * 0.85 * shadowScale, e.r * 0.34 * shadowScale, 0, 0, TAU);
      ctx.fill();

      ctx.translate(0, -strideLift);
      if (strideTilt + kbTilt !== 0) ctx.rotate(strideTilt + kbTilt);
      const pack = guestPacks[e.kind];
      const sp = guestSprites[e.kind];
      const flipX = sp && sp.complete && sp.naturalWidth > 0 && game.player.x < e.x ? -1 : 1;
      ctx.scale(scaleX * flipX, scaleY);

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
        ctx.drawImage(imgSrc, -size / 2, -size / 2, size, size);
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
        const fr = 12 + Math.sin(now * 0.02 + e.id) * 2.5;
        ctx.drawImage(softSparkGoldTex, -fr, -e.r - 8 - fr, fr * 2, fr * 2);
      }
      if (e.fragile > 0) {
        const vr = e.r + 14;
        ctx.drawImage(tofuGlowTex, -vr, -vr, vr * 2, vr * 2);
      }
      ctx.restore();

      // 单层经典扣减进度条（精英 / Boss / VIP / 评审团常驻血条）
      const mhp = Math.max(1, e.maxHp || e.hp);
      if (e.hp < mhp || e.kind === 5 || e.kind === 7 || e.kind === 9 || e.mark >= 2) {
        const bw = e.r * 1.85;
        const bx = e.x - bw / 2;
        const by = e.y - e.r - 14;
        const hpRatio = Math.max(0, Math.min(1, e.hp / mhp));
        ctx.fillStyle = 'rgba(20, 12, 18, 0.78)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        if (hpRatio > 0.01) {
          ctx.fillStyle =
            e.mark === 2
              ? '#ef4444'
              : e.mark === 3
                ? '#ffd65a'
                : e.mark === 4
                  ? '#86efac'
                  : e.kind === 9
                    ? '#ffd65a'
                    : e.kind === 6
                      ? '#fb923c'
                      : '#ff6b5b';
          ctx.fillRect(bx, by, bw * hpRatio, 5);
        }
      }
      // 精英/Boss/VIP/评审团 名称小签 或 食客催单反差气泡
      if (e.mark >= 2) {
        const rTag = e.mark === 2 ? '嗜辣评委' : e.mark === 3 ? '甜党评委' : '怕辣评委';
        ctx.fillStyle = e.mark === 2 ? '#ff9e75' : e.mark === 3 ? '#ffe066' : '#86efac';
        ctx.font = 'bold 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rTag, e.x, e.y - e.r - 19);
      } else if (e.kind === 5 || e.kind === 6 || e.kind === 7 || e.kind === 9) {
        ctx.fillStyle = e.kind === 9 ? '#ffd65a' : '#fff5d6';
        ctx.font = 'bold 12px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        const tag = e.kind === 9 ? `金冠VIP探子 ${Math.ceil(e.life)}s` : names[e.kind];
        ctx.fillText(tag, e.x, e.y - e.r - 19);
      } else if (tauntBubblesLeft > 0 && e.taunt && e.fire <= 0 && (e.x - game.player.x) ** 2 + (e.y - game.player.y) ** 2 < 290 ** 2) {
        tauntBubblesLeft--;
        ctx.save();
        const tw = getBubbleWidth(e.taunt, false);
        ctx.font = 'bold 11px "PingFang SC", sans-serif';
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

    // 5.8 颠勺滑步柔焰气浪残影（告别粗黄直线段）
    if (game.dashTrail > 0) {
      const alpha = Math.max(0, Math.min(1, game.dashTrail / 0.26));
      const dx = game.player.x - game.dashStart.x;
      const dy = game.player.y - game.dashStart.y;
      const distLen = Math.hypot(dx, dy);
      if (distLen > 8) {
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(game.dashStart.x, game.dashStart.y);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(dashTrailTex, 0, -28, distLen + 16, 56);
        ctx.restore();
        const ghostCart = cartPacks[game.characterId]?.base;
        if (ghostCart && ghostCart.complete && ghostCart.naturalWidth > 0) {
          for (let gIdx = 1; gIdx <= 2; gIdx++) {
            const frac = gIdx / 3;
            ctx.save();
            ctx.globalAlpha = alpha * (0.14 + frac * 0.16);
            ctx.translate(game.dashStart.x + dx * frac, game.dashStart.y + dy * frac);
            ctx.drawImage(ghostCart, -46, -46, 92, 92);
            ctx.restore();
          }
        }
      }
    }

    // 5.9 稀有增益人群上方克制透光点（彻底取消突兀竖直光条，仅在被遮挡时微微透出柔和暖金星辉）
    for (const q of game.loot.items) {
      if (q.life <= 0 || q.kind !== 5) continue;
      if (q.x < visL - 40 || q.x > visR + 40 || q.y < visT - 60 || q.y > visB + 40) continue;
      const lift = 3 + Math.sin(now * 0.0052 + q.id) * 3.6;
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.007 + q.id);
      const r = 11 + pulse * 4;
      ctx.save();
      ctx.globalAlpha = 0.34 + pulse * 0.24;
      ctx.drawImage(softSparkGoldTex, q.x - r, q.y - lift - 20 - r, r * 2, r * 2);
      ctx.restore();
    }

    // 6. 玩家手绘小吃车
    ctx.save();
    ctx.translate(game.player.x, game.player.y);
    if (game.canPerfectDash) {
      const pPulse = 0.5 + 0.5 * Math.sin(now * 0.018);
      const pr = 68 + pPulse * 6;
      ctx.save();
      ctx.globalAlpha = 0.55 + pPulse * 0.35;
      ctx.drawImage(perfectDashTex, -pr, -pr, pr * 2, pr * 2);
      ctx.restore();
    }
    if (game.shield > 0) {
      const sr = 62 + Math.sin(now * 0.008) * 2;
      ctx.drawImage(shieldDomeTex, -sr, -sr, sr * 2, sr * 2);
    }
    if (game.fever > 0 || game.effects.has('buff_chili_oil') || game.comboTier === 3) {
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
    const activeCartPack = cartPacks[game.characterId] || cartPacks[0];
    const activeCartSprite = activeCartPack.base;
    if (game.hasHex(101)) {
      // 棱彩「食神分身」：在世界坐标系绘制半透明金色学徒帮厨虚影跟随主摊车
      const cdx = game.clonePos.x - game.player.x;
      const cdy = game.clonePos.y - game.player.y;
      ctx.save();
      ctx.translate(cdx, cdy);
      ctx.globalAlpha = 0.62 + Math.sin(now * 0.01) * 0.1;
      ctx.fillStyle = 'rgba(255, 214, 102, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 6, 36, 0, TAU);
      ctx.fill();
      if (activeCartSprite.complete && activeCartSprite.naturalWidth > 0) {
        ctx.drawImage(activeCartSprite, -36, -36, 72, 72);
      }
      ctx.restore();
    }
    const wob = Math.sin(now * 0.012) * 0.03 + game.moveVx * 0.14;
    ctx.translate(0, roadBump);
    ctx.rotate(wob);
    if (activeCartSprite.complete && activeCartSprite.naturalWidth > 0) {
      const cartImg: CanvasImageSource = game.hurt > 0.12 ? (activeCartPack.flash ?? activeCartSprite) : activeCartSprite;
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
        // 炭火烤串签：柔和流焰彗尾 + 焦香肉串（告别硬三角形与简陋线条）
        const isEvo = game.weapons[0] === 6;
        ctx.drawImage(isEvo ? skewerEvoTrailTex : skewerTrailTex, -46, -12, 62, 24);
        ctx.fillStyle = '#f5d9a8';
        drawRoundedRect(-17, -1.6, 35, 3.2, 1.6);
        ctx.fill();
        for (let m = -8; m <= 8; m += 8) {
          ctx.fillStyle = isEvo ? '#f59e0b' : '#c23b16';
          ctx.beginPath();
          ctx.arc(m, 0, 5.4, 0, TAU);
          ctx.fill();
          ctx.fillStyle = isEvo ? '#fef08a' : '#ff9a52';
          ctx.beginPath();
          ctx.arc(m - 1.5, -1.6, 2, 0, TAU);
          ctx.fill();
        }
      } else if (q.kind === 3) {
        // 手打牛肉丸：柔和弹性金光彗尾 + 旋转手绘贴图（告别硬三角形）
        ctx.drawImage(beefTrailTex, -42, -13, 46, 26);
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
        // 铁板烤冷面回旋镖：手绘烤冷面高速旋转 + 渐隐月牙风刃光环（告别单薄细弧线）
        ctx.rotate(q.age * 13);
        const br = q.r * 1.38;
        ctx.drawImage(bladeSpinTex, -br, -br, br * 2, br * 2);
        if (noodleSprite.complete && noodleSprite.naturalWidth > 0) {
          const s = q.r * 2.1;
          ctx.drawImage(noodleSprite, -s / 2, -s / 2, s, s);
        } else {
          ctx.fillStyle = '#f6c873';
          drawRoundedRect(-q.r * 0.85, -q.r * 0.55, q.r * 1.7, q.r * 1.1, 8);
          ctx.fill();
        }
      } else if (q.kind === 5) {
        // 长嘴壶工夫茶高压茶瀑：三层流光水柱 + 末端水花（漫街茶雾分支加宽）
        const isEvo = game.weapons[5] === 6;
        const wide = game.hasBranch(5, 1);
        const w = wide ? (isEvo ? 36 : 26) : isEvo ? 26 : 16;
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
        // 糖画小兽 / 非遗金龙（真实手绘糖画金龙贴图 + 鎏金流光柔珠尾迹，告别细曲线）
        const isEvo = game.weapons[7] === 6;
        for (let seg = 1; seg <= 5; seg++) {
          const u = seg / 5;
          const sx = -seg * (isEvo ? 9.5 : 7.5);
          const sy = Math.sin(q.age * 16 - seg * 0.7) * (3 + u * 5);
          const sr = (isEvo ? 16 : 12) * (1.15 - u * 0.72);
          ctx.globalAlpha = (1 - u * 0.72) * (isEvo ? 0.85 : 0.68);
          ctx.drawImage(softSparkGoldTex, sx - sr, sy - sr, sr * 2, sr * 2);
        }
        ctx.globalAlpha = 1;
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

    // 9. 弹跳投喂数字与满足飘字（离屏贴图缓存 + 零 save/restore/strokeText 绘制）
    for (const t of game.texts.items) {
      if (t.x < visL - 100 || t.x > visR + 100 || t.y < visT - 90 || t.y > visB + 90) continue;
      const ratio = Math.max(0, Math.min(1, t.life / 0.75));
      const pop = ratio > 0.75 ? 1 + (1 - ratio) * 2.2 : 1;
      const tier = t.kind === -3 ? 'crit' : t.kind === -2 ? 'dmg' : 'praise';
      const sc = tier === 'crit' ? pop * 1.28 : tier === 'dmg' ? pop * 0.92 : 1;
      const sp = getTextSprite(t.label, t.color, tier);
      const dw = sp.w * sc;
      const dh = sp.h * sc;
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.drawImage(sp.canvas, t.x - dw / 2, t.y - dh / 2, dw, dh);
    }
    ctx.globalAlpha = 1;

    drawCameraShot(ctx, game.cameraShot);
    dashGesture.draw(ctx, game);
    ctx.restore();

    if (game.goldenHour) {
      // 夜市黄金档暖金边缘柔光内辉与烟火星辉（预烘焙离屏光幕，零每帧全屏径向渐变）
      const pulse = 0.24 + Math.sin(now * 0.008) * 0.08;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.drawImage(goldenTex, 0, 0, VIEW_W, viewH);
      for (let i = 0; i < 6; i++) {
        const phase = (now * 0.0012 + i * 0.37) % 1;
        const fxX = (i % 2 === 0 ? 54 : VIEW_W - 54) + Math.sin(i * 3.1) * 18;
        const fxY = 210 + i * 110;
        const r = 18 + phase * 36;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.55;
        ctx.drawImage(buffRippleTex, fxX - r, fxY - r, r * 2, r * 2);
        const coreR = 10 + (1 - phase) * 12;
        ctx.drawImage(softSparkGoldTex, fxX - coreR, fxY - coreR, coreR * 2, coreR * 2);
      }
      ctx.restore();
    }

    // 10. 屏外关键目标方向指示箭头 + 预烘焙边缘柔暗角聚焦与爆发/进化光幕
    drawOffscreenArrows(now, camX, camY);
    ctx.drawImage(vigTex, 0, 0, VIEW_W, viewH);
    if (game.hp / Math.max(1, game.max) < 0.28) {
      const lowPulse = 0.24 + 0.14 * Math.sin(now * 0.01);
      ctx.globalAlpha = lowPulse;
      ctx.drawImage(lowHpTex, 0, 0, VIEW_W, viewH);
      ctx.globalAlpha = 1;
    }
    if (game.evoFlash > 0) {
      ctx.fillStyle = `rgba(255, 224, 110, ${(game.evoFlash * 0.24).toFixed(2)})`;
      ctx.fillRect(0, 0, VIEW_W, viewH);
    }
    if (game.fever > 0) {
      const pulse = Math.max(0, Math.min(1, 0.28 + Math.sin(now * 0.012) * 0.08));
      ctx.globalAlpha = pulse;
      ctx.drawImage(feverTex, 0, 0, VIEW_W, viewH);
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

  /** 屏外关键目标方向箭头（橘座 / 美食探子 / 增益 / 吸金磁铁 / 大胃王礼盒 / 精英与博主） */
  function drawOffscreenArrows(now: number, camX: number, camY: number) {
    if (!game) return;
    const markers: { x: number; y: number; color: string; tag: string }[] = [];
    for (const e of game.guests.items) {
      if (e.life <= 0 || e.leave > 0) continue;
      if (e.mark >= 2) markers.push({ x: e.x, y: e.y, color: e.mark === 2 ? '#ef4444' : e.mark === 3 ? '#ffd65a' : '#86efac', tag: '评' });
      else if (e.kind === 6) markers.push({ x: e.x, y: e.y, color: '#fb923c', tag: '猫' });
      else if (e.kind === 9) markers.push({ x: e.x, y: e.y, color: '#ffe066', tag: '探' });
      else if (e.kind === 5) markers.push({ x: e.x, y: e.y, color: '#ff8a3d', tag: '胃' });
      else if (e.kind === 7) markers.push({ x: e.x, y: e.y, color: '#ef4444', tag: '博' });
    }
    for (const l of game.loot.items) {
      if (l.life <= 0) continue;
      if (l.kind === 2) markers.push({ x: l.x, y: l.y, color: '#ffd65a', tag: '礼' });
      else if (l.kind === 3) markers.push({ x: l.x, y: l.y, color: '#f87171', tag: '磁' });
      else if (l.kind === 5 && l.next > 0) markers.push({ x: l.x, y: l.y, color: '#fb923c', tag: buffArrowTag(l.label) });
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
      if (game.choices.length || game.result || game.pendingRevive) dashGesture.cancel();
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
    // BGM 仅在局内战斗播放；首页/大厅按需求不放 BGM（音效仍可在界面操作触发）
    const menuCover = !menuOverlay.classList.contains('hidden');
    bgm.tick(dt, sound.ctx, playing && !paused, sound.muted, !!(game && game.fever > 0), sound.getSample('bgm'));

    // 仅战斗与关底烟花演出逐帧重绘；暂停、三选一、弹窗、结算与首页时把画布刷新降到 10fps / 跳过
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
    if (game && (hudAccum >= 0.095 || game.choices.length > 0 || !!game.result || game.pendingRevive)) {
      hudAccum = 0;
      updateHud();
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  resize();
  syncMuteButtons();
  updateHintText();
  const updatesVisible = setupUpdates();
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
