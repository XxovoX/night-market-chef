/**
 * 微信端美术资源与离屏贴图：复用 assets/resources 下的手绘贴图、预烘焙光幕/彗尾/晶石贴图与飘字缓存。
 * 所有离屏 canvas 在 initGfx() 中创建（必须在 initEnv 之后，保证首个小游戏 canvas 是上屏 canvas）。
 */
import { makeBattleLight } from '../web/renderer';
import { BUFF_ICONS, CHEF_CARTS, DISH_ICONS, UI_ICONS } from '../assets/scripts/polish';
import { createCanvas, createImage, createOffscreenCanvas, imageReady } from './env';

export interface SpritePack {
  base: any;
  flash?: any;
  fire?: any;
  slow?: any;
  fed?: any;
}

type TintMode = 'flash' | 'fire' | 'slow' | 'fed';

function bakeSpriteVariant(img: any, mode: TintMode): any {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!w || !h) return undefined;
  const c = createOffscreenCanvas(w, h);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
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
        px[i] = Math.min(255, Math.round(r * 0.42 + 195));
        px[i + 1] = Math.min(255, Math.round(gr * 0.42 + 188));
        px[i + 2] = Math.min(255, Math.round(b * 0.42 + 170));
      } else if (mode === 'fire') {
        const lum = r * 0.35 + gr * 0.45 + b * 0.2;
        px[i] = Math.min(255, Math.round(r * 0.85 + lum * 0.42 + 78));
        px[i + 1] = Math.min(255, Math.round(gr * 0.56 + 22));
        px[i + 2] = Math.min(255, Math.round(b * 0.24));
      } else if (mode === 'slow') {
        const lum = r * 0.3 + gr * 0.55 + b * 0.15;
        px[i] = Math.min(255, Math.round(r * 0.38 + 30));
        px[i + 1] = Math.min(255, Math.round(gr * 0.72 + lum * 0.26 + 38));
        px[i + 2] = Math.min(255, Math.round(b * 0.75 + lum * 0.42 + 86));
      } else {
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
  const pack: SpritePack = { base: null };
  pack.base = createImage(src, image => {
    for (const m of modes) pack[m] = bakeSpriteVariant(image, m);
  });
  return pack;
}

export function makeScreenGlowTex(innerRatio: number, stops: [number, string][]): any {
  const c = createOffscreenCanvas(160, 280);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const gr = g.createRadialGradient(80, 140, 80 * innerRatio, 80, 140, 154);
  for (const [offset, color] of stops) gr.addColorStop(offset, color);
  g.fillStyle = gr;
  g.fillRect(0, 0, 160, 280);
  return c;
}

function makeRadialTex(size: number, stops: [number, string][]): any {
  const c = createOffscreenCanvas(size, size);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) gr.addColorStop(offset, color);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeCometTex(tailRgba: string, midRgba: string, headRgba: string): any {
  const c = createOffscreenCanvas(96, 36);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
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

function makeBladeSpinTex(): any {
  const c = createOffscreenCanvas(128, 128);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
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

function makeChargeLaneTex(): any {
  const c = createOffscreenCanvas(256, 48);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const vg = g.createLinearGradient(0, 0, 0, 48);
  vg.addColorStop(0, 'rgba(255,68,68,0)');
  vg.addColorStop(0.24, 'rgba(255,72,64,0.22)');
  vg.addColorStop(0.5, 'rgba(255,112,86,0.46)');
  vg.addColorStop(0.76, 'rgba(255,72,64,0.22)');
  vg.addColorStop(1, 'rgba(255,68,68,0)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 256, 48);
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

function makeOrbTex(tier: 'xp_s' | 'xp_m' | 'xp_l' | 'coin_s' | 'coin_l'): any {
  const c = createOffscreenCanvas(48, 48);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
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
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#92400e';
    g.fillRect(cx - (big ? 3.2 : 2.2), cy - (big ? 3.2 : 2.2), big ? 6.4 : 4.4, big ? 6.4 : 4.4);
    g.fillStyle = 'rgba(255,253,235,0.88)';
    g.beginPath();
    g.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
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
    g.moveTo(cx, cy - ry);
    g.lineTo(cx + rx, cy);
    g.lineTo(cx, cy + ry);
    g.lineTo(cx - rx, cy);
    g.closePath();
  } else {
    g.arc(cx, cy, rx, 0, Math.PI * 2);
  }
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.82)';
  g.beginPath();
  g.ellipse(cx - rx * 0.28, cy - ry * 0.28, rx * 0.3, ry * 0.18, -0.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

export const G = {
  ready: false,
  light: null! as ReturnType<typeof makeBattleLight>,
  plazaMap: null as any,
  cartPacks: [] as SpritePack[],
  guestPacks: [] as (SpritePack | null)[],
  guestSprites: [] as any[],
  catSprite: null as any,
  buffSprites: {} as Record<string, any>,
  dishSprites: [] as any[],
  cardSilver: null as any,
  cardGold: null as any,
  cardPrism: null as any,
  ageIcon: null as any,
  iconSprites: {} as Record<string, any>,
  // 预烘焙贴图
  vigTex: null as any,
  feverTex: null as any,
  goldenTex: null as any,
  lowHpTex: null as any,
  warmGlowTex: null as any,
  tofuGlowTex: null as any,
  spotlightTex: null as any,
  hotpotPoolTex: null as any,
  hotpotPoolEvoTex: null as any,
  whiteBrothPoolTex: null as any,
  aromaWaveTex: null as any,
  aromaWaveEvoTex: null as any,
  dashWaveTex: null as any,
  buffAuraTex: null as any,
  buffRippleTex: null as any,
  softSparkGoldTex: null as any,
  shieldDomeTex: null as any,
  perfectDashTex: null as any,
  chiliPoolTex: null as any,
  saucePoolTex: null as any,
  teaMistTex: null as any,
  sugarPoolTex: null as any,
  hotpotWarnTex: null as any,
  xpTrailTex: null as any,
  xpBigTrailTex: null as any,
  coinTrailTex: null as any,
  skewerTrailTex: null as any,
  skewerEvoTrailTex: null as any,
  beefTrailTex: null as any,
  dashTrailTex: null as any,
  bladeSpinTex: null as any,
  chargeLaneTex: null as any,
  xpOrbTex: null as any,
  xpOrbMidTex: null as any,
  xpOrbBigTex: null as any,
  coinOrbTex: null as any,
  coinOrbBigTex: null as any,
};

export function initGfx() {
  if (G.ready) return;
  G.ready = true;

  const loadImg = (src: string) => createImage(src);

  G.cartPacks = CHEF_CARTS.map((src) => loadSpritePack(src, ['flash']));
  G.plazaMap = loadImg('sprites/plaza_map.jpg');
  G.vigTex = makeScreenGlowTex(0.62, [
    [0, 'rgba(14, 9, 8, 0)'],
    [1, 'rgba(14, 9, 8, 0.34)'],
  ]);
  G.feverTex = makeScreenGlowTex(0.55, [
    [0, 'rgba(255, 136, 40, 0)'],
    [1, 'rgba(255, 118, 36, 1)'],
  ]);
  G.goldenTex = makeScreenGlowTex(0.58, [
    [0, 'rgba(255, 214, 90, 0)'],
    [1, 'rgba(255, 206, 72, 0.92)'],
  ]);
  G.lowHpTex = makeScreenGlowTex(0.52, [
    [0, 'rgba(232, 68, 52, 0)'],
    [1, 'rgba(232, 54, 42, 0.92)'],
  ]);

  for (const [bid, src] of Object.entries(BUFF_ICONS)) G.buffSprites[bid] = loadImg(src);
  G.cardSilver = loadImg('sprites/ui/card_silver.png');
  G.cardGold = loadImg('sprites/ui/card_gold.png');
  G.cardPrism = loadImg('sprites/ui/card_prism.png');
  G.ageIcon = loadImg('sprites/ui/age_8_plus.png');
  G.dishSprites = DISH_ICONS.map((src) => loadImg(src));
  for (const [k, src] of Object.entries(UI_ICONS)) G.iconSprites[k] = loadImg(src);

  const catPack = loadSpritePack('sprites/guest_cat.png', ['flash', 'fire', 'slow', 'fed']);
  G.catSprite = catPack.base;
  G.guestPacks = [
    loadSpritePack('sprites/guest_worker.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/guest_student.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/guest_selfie.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/guest_mild.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/guest_rider.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/guest_elite.png', ['flash', 'fire', 'slow', 'fed']),
    catPack,
    loadSpritePack('sprites/guest_boss.png', ['flash', 'fire', 'slow', 'fed']),
    loadSpritePack('sprites/prop_barrel.png', ['flash']),
    loadSpritePack('sprites/guest_vip.png', ['flash', 'fire', 'slow', 'fed']),
  ];
  G.guestSprites = G.guestPacks.map((p) => (p ? p.base : null));

  G.warmGlowTex = makeRadialTex(128, [
    [0, 'rgba(255,206,120,0.42)'],
    [0.62, 'rgba(255,164,78,0.13)'],
    [1, 'rgba(255,160,72,0)'],
  ]);
  G.tofuGlowTex = makeRadialTex(128, [
    [0, 'rgba(192,132,252,0.42)'],
    [1, 'rgba(192,132,252,0)'],
  ]);
  G.spotlightTex = makeRadialTex(128, [
    [0, 'rgba(255,250,210,0.55)'],
    [0.75, 'rgba(255,92,92,0.32)'],
    [1, 'rgba(255,64,64,0)'],
  ]);
  G.hotpotPoolTex = makeRadialTex(128, [
    [0, 'rgba(245,76,28,0.52)'],
    [0.62, 'rgba(186,28,18,0.42)'],
    [1, 'rgba(120,14,12,0)'],
  ]);
  G.hotpotPoolEvoTex = makeRadialTex(128, [
    [0, 'rgba(255,152,38,0.62)'],
    [0.62, 'rgba(186,28,18,0.42)'],
    [1, 'rgba(120,14,12,0)'],
  ]);
  G.whiteBrothPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,250,235,0.58)'],
    [0.62, 'rgba(220,236,214,0.42)'],
    [1, 'rgba(180,210,185,0)'],
  ]);
  G.aromaWaveTex = makeRadialTex(128, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(0,0,0,0)'],
    [0.75, 'rgba(74,222,128,0.28)'],
    [0.93, 'rgba(134,239,172,0.5)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  G.aromaWaveEvoTex = makeRadialTex(128, [
    [0, 'rgba(0,0,0,0)'],
    [0.55, 'rgba(0,0,0,0)'],
    [0.75, 'rgba(217,70,239,0.32)'],
    [0.93, 'rgba(255,214,90,0.55)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  G.dashWaveTex = makeRadialTex(128, [
    [0, 'rgba(255,224,110,0)'],
    [0.52, 'rgba(255,214,90,0)'],
    [0.74, 'rgba(255,158,64,0.34)'],
    [0.88, 'rgba(255,236,156,0.72)'],
    [1, 'rgba(255,214,90,0)'],
  ]);
  G.buffAuraTex = makeRadialTex(128, [
    [0, 'rgba(255,224,128,0.54)'],
    [0.45, 'rgba(255,176,68,0.24)'],
    [0.8, 'rgba(255,146,48,0.08)'],
    [1, 'rgba(255,146,48,0)'],
  ]);
  G.buffRippleTex = makeRadialTex(128, [
    [0, 'rgba(255,224,128,0)'],
    [0.64, 'rgba(255,224,128,0)'],
    [0.82, 'rgba(255,224,128,0.48)'],
    [0.92, 'rgba(255,244,200,0.28)'],
    [1, 'rgba(255,224,128,0)'],
  ]);
  G.softSparkGoldTex = makeRadialTex(64, [
    [0, 'rgba(255,253,238,0.95)'],
    [0.32, 'rgba(255,216,102,0.58)'],
    [0.68, 'rgba(255,168,62,0.16)'],
    [1, 'rgba(255,168,62,0)'],
  ]);
  G.shieldDomeTex = makeRadialTex(144, [
    [0, 'rgba(125,211,252,0.05)'],
    [0.68, 'rgba(125,211,252,0.14)'],
    [0.86, 'rgba(186,230,253,0.56)'],
    [0.95, 'rgba(224,242,254,0.35)'],
    [1, 'rgba(125,211,252,0)'],
  ]);
  G.perfectDashTex = makeRadialTex(144, [
    [0, 'rgba(255,224,102,0)'],
    [0.68, 'rgba(255,224,102,0)'],
    [0.84, 'rgba(255,214,90,0.44)'],
    [0.93, 'rgba(255,248,200,0.52)'],
    [1, 'rgba(255,214,90,0)'],
  ]);
  G.chiliPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,96,46,0.34)'],
    [0.65, 'rgba(220,56,28,0.22)'],
    [1, 'rgba(180,36,20,0)'],
  ]);
  G.saucePoolTex = makeRadialTex(128, [
    [0, 'rgba(234,92,16,0.4)'],
    [0.68, 'rgba(214,72,14,0.26)'],
    [0.9, 'rgba(255,168,72,0.18)'],
    [1, 'rgba(234,88,12,0)'],
  ]);
  G.teaMistTex = makeRadialTex(128, [
    [0, 'rgba(167,243,208,0.24)'],
    [0.6, 'rgba(134,239,172,0.22)'],
    [0.86, 'rgba(186,230,196,0.34)'],
    [1, 'rgba(134,239,172,0)'],
  ]);
  G.sugarPoolTex = makeRadialTex(128, [
    [0, 'rgba(255,216,96,0.34)'],
    [0.68, 'rgba(245,176,48,0.22)'],
    [0.9, 'rgba(255,232,148,0.22)'],
    [1, 'rgba(245,176,48,0)'],
  ]);
  G.hotpotWarnTex = makeRadialTex(128, [
    [0, 'rgba(255,108,48,0.32)'],
    [0.58, 'rgba(255,86,36,0.16)'],
    [0.84, 'rgba(255,142,72,0.44)'],
    [1, 'rgba(255,92,42,0)'],
  ]);

  G.xpTrailTex = makeCometTex('rgba(56,189,248,0)', 'rgba(56,189,248,0.45)', 'rgba(224,242,254,0.92)');
  G.xpBigTrailTex = makeCometTex('rgba(168,85,247,0)', 'rgba(110,231,183,0.52)', 'rgba(245,208,254,0.94)');
  G.coinTrailTex = makeCometTex('rgba(255,176,32,0)', 'rgba(255,196,64,0.5)', 'rgba(255,248,196,0.94)');
  G.skewerTrailTex = makeCometTex('rgba(255,96,24,0)', 'rgba(255,126,44,0.62)', 'rgba(255,244,200,0.94)');
  G.skewerEvoTrailTex = makeCometTex('rgba(255,168,36,0)', 'rgba(255,214,90,0.72)', 'rgba(255,252,224,0.96)');
  G.beefTrailTex = makeCometTex('rgba(255,188,64,0)', 'rgba(255,206,96,0.5)', 'rgba(255,244,192,0.86)');
  G.dashTrailTex = makeCometTex('rgba(255,152,48,0)', 'rgba(255,204,84,0.48)', 'rgba(255,248,210,0.82)');

  G.bladeSpinTex = makeBladeSpinTex();
  G.chargeLaneTex = makeChargeLaneTex();
  G.light = makeBattleLight(createOffscreenCanvas);
  G.xpOrbTex = makeOrbTex('xp_s');
  G.xpOrbMidTex = makeOrbTex('xp_m');
  G.xpOrbBigTex = makeOrbTex('xp_l');
  G.coinOrbTex = makeOrbTex('coin_s');
  G.coinOrbBigTex = makeOrbTex('coin_l');
  void createCanvas;
}

function attachOnLoad(img: any, cb: () => void) {
  if (imageReady(img)) {
    cb();
    return;
  }
  try {
    const prev = img.onload;
    img.onload = () => {
      if (typeof prev === 'function') prev();
      cb();
    };
  } catch {
    // 忽略
  }
}

// ===== 飘字离屏贴图缓存 =====

interface TextSpriteEntry {
  canvas: any;
  w: number;
  h: number;
}

const textSpriteCache = new Map<string, TextSpriteEntry>();
const bubbleWidthCache = new Map<string, number>();

export function getTextSprite(label: string, color: string, tier: 'crit' | 'dmg' | 'praise'): TextSpriteEntry {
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
  const probe = createOffscreenCanvas(8, 8);
  const g0 = probe.getContext('2d') as CanvasRenderingContext2D;
  g0.font = font;
  const tw = Math.ceil(g0.measureText(label).width);
  const pad = strokeW + 6;
  const w = Math.max(24, tw + pad * 2);
  const h = Math.ceil(fontSize * 1.45) + pad;
  const c = createOffscreenCanvas(w, h);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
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

export function getBubbleWidth(ctx: CanvasRenderingContext2D, str: string, large: boolean): number {
  const key = `${large ? 'L' : 'S'}|${str}`;
  const hit = bubbleWidthCache.get(key);
  if (hit !== undefined) return hit;
  ctx.font = large ? 'bold 12px "PingFang SC", sans-serif' : 'bold 11px "PingFang SC", sans-serif';
  const w = Math.ceil(ctx.measureText(str).width) + 14;
  if (bubbleWidthCache.size > 160) bubbleWidthCache.clear();
  bubbleWidthCache.set(key, w);
  return w;
}
