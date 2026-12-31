import { applyPose, worldTransform } from './battle-draw';
import type { Game, Thing } from '../assets/scripts/game';
import { HOTPOT_FLIGHT, TAU } from '../assets/scripts/data/constants';

type Brush = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const { sin, cos, PI, min, max } = Math;
const cream = '#fff9c9';

// 沿原笔触的连续曲线取切线，保留两端尖角及中点宽度。
function sprayCurl(path: Path2D, a: number, sweep: number, start: number, end: number, width: number) {
  const n = 4;
  path.moveTo(cos(a) * start, sin(a) * start);
  for (const dir of [1, -1]) {
    let cx = 0, cy = 0;
    for (let j = 0; j <= n; j++) {
      const u = dir > 0 ? j / n : 1 - j / n;
      const angle = a + sweep * u;
      const radius = start + (end - start) * u + dir * width * sin(u * PI) * 0.5;
      const dr = end - start + dir * width * PI * cos(u * PI) * 0.5;
      const x = cos(angle) * radius, y = sin(angle) * radius;
      const dx = (cos(angle) * dr - y * sweep) * dir / (3 * n);
      const dy = (sin(angle) * dr + x * sweep) * dir / (3 * n);
      if (j) path.bezierCurveTo(cx, cy, x - dx, y - dy, x, y);
      cx = x + dx;
      cy = y + dy;
    }
  }
}

// 弧形笔触，两端收尖。只在初始化图集时采样轮廓。
function curl(c: Brush, ink: Ink, a: number, sweep: number, start: number, end: number, width: number) {
  c.beginPath();
  for (let j = 0; j <= 64; j++) {
    const u = 1 - Math.abs(32 - j) / 32;
    const angle = a + sweep * u;
    const radius = start + (end - start) * u + (j < 32 ? 1 : -1) * width * sin(u * PI) * 0.5;
    c.lineTo(cos(angle) * radius, sin(angle) * radius);
  }
  c.fillStyle = ink;
  c.fill();
}

function oval(c: Brush, ink: Ink, x: number, y: number, rx: number, ry = rx, angle = 0) {
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  c.fill();
}

function liquid(c: Brush, cool: boolean) {
  const dark = cool ? '#175578' : '#661127',
    base = cool ? '#439fa9' : '#bc2021';
  const mid = cool ? '#91e8da' : '#ff551a',
    edge = cool ? '#defff4' : '#ffb625';
  const shine = cool ? '#fffef2' : cream;
  const gr = c.createRadialGradient(-12, -20, 6, 0, 0, 106);
  gr.addColorStop(0, mid);
  gr.addColorStop(0.48, base);
  gr.addColorStop(0.83, dark);
  gr.addColorStop(1, mid);
  // 不规则液面，保留独立的外轮廓和破碎的亮边。
  c.beginPath();
  for (let i = 0; i <= 180; i++) {
    const a = (i * TAU) / 180;
    const r = 94 + 5 * sin(5 * a + 1) + 3 * sin(13 * a) + 2 * cos(21 * a);
    c.lineTo(cos(a) * r, sin(a) * r);
  }
  c.closePath();
  c.strokeStyle = dark;
  c.lineWidth = 10;
  c.stroke();
  c.strokeStyle = edge;
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = gr;
  c.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7;
    curl(c, mid, a, 0.86, 76, 96, 14);
    curl(c, edge, a + 0.12, 0.66, 80, 98, 6);
    curl(c, shine, a + 0.35, 0.36, 89, 97, 3);
    curl(c, base, a - 0.2, 0.78, 82, 69, 9);
    curl(c, edge, a + 0.45, 0.35, 98, 114, 5);
    oval(c, edge, cos(a) * 108, sin(a) * 108, 2 + (i % 3));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    curl(c, dark, a, 2.4, 17, 74, 26);
    curl(c, mid, a - 0.22, 2.6, 10, 75, 18);
    curl(c, edge, a + 0.42, 1.73, 25, 71, 6);
    curl(c, shine, a + 0.96, 0.95, 36, 61, 2.4);
    curl(c, mid, a - 0.1, 1.64, 58, 76, 7);
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      r = 18 + ((i * 37) % 68),
      x = cos(a) * r,
      y = sin(a) * r,
      s = 1.4 + (i % 4);
    oval(c, mid, x, y, s * 1.5, s, a + PI / 2);
    oval(c, edge, x - 1, y - 1, s * 0.65);
  }
  // 红油里弯曲的辣椒，白汤里成对的鲜叶。
  for (let i = 0; i < 2; i++) {
    c.save();
    c.rotate(i * 3.6 + 0.2);
    c.translate(46, -9);
    c.rotate(-0.7);
    c.scale(1.52, 1.52);
    c.beginPath();
    c.moveTo(-9, -21);
    c.bezierCurveTo(20, -9, 16, 18, 4, 20);
    c.bezierCurveTo(-9, 20, 5, 1, -9, -21);
    c.strokeStyle = dark;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = cool ? '#34bc71' : '#fd2914';
    c.fill();
    oval(c, cool ? '#bdff85' : '#ffab47', 5, 0, 2, 10, -0.25);
    oval(c, '#376333', 5, 19, 8, 4, 0.32);
    oval(c, '#c8eb56', 2, 22, 3, 7, 0.56);
    c.restore();
  }
}

function streak(c: Brush, primary: string, secondary: string) {
  const grad = c.createLinearGradient(-120, 0, 90, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.6, primary);
  grad.addColorStop(1, secondary);
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(-124, 0);
  c.quadraticCurveTo(-35, -3, 52, -25);
  c.lineTo(22, -11);
  c.quadraticCurveTo(116, -33, 121, 0);
  c.quadraticCurveTo(110, 34, -60, 21);
  c.lineTo(6, 13);
  c.closePath();
  c.fill();
  oval(c, secondary, 62, 0, 59, 10);
  oval(c, cream, 82, -2, 39, 4);
  oval(c, primary, -42, -19, 24, 2, -0.07);
}

function star(c: Brush, x: number, y: number, r: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.1, y - r * 0.1, x + r * 0.76, y);
  c.quadraticCurveTo(x + r * 0.1, y + r * 0.1, x, y + r);
  c.quadraticCurveTo(x - r * 0.1, y + r * 0.1, x - r * 0.76, y);
  c.quadraticCurveTo(x - r * 0.1, y - r * 0.1, x, y - r);
  c.fill();
}

// 每格以原始 256 像素为单位记录取样矩形，保留双线性插值的透明边。
// 不缩放源图，不重排图层。改图时 tests/battle-fx.mjs 会逐像素检查留边。
const liquidRect = [16, 14, 230, 232];
const waveRect = [22, 14, 226, 232];
const trailRect = [4, 98, 250, 60];
export const combatRects = [
  liquidRect,
  liquidRect,
  [36, 36, 184, 184],
  [6, 8, 240, 242],
  waveRect,
  waveRect,
  waveRect,
  [12, 18, 232, 220],
  trailRect,
  trailRect,
  trailRect,
  [14, 42, 232, 44],
  [92, 16, 118, 216],
  [116, 16, 132, 188],
  [0, 0, 256, 256],
  [12, 26, 232, 210],
];

// 各端共享一张局内图集。每格独立留边，范围圈按画布尺寸另行缓存。
export function makeCombatFx(createSurface?: (w: number, h: number) => HTMLCanvasElement, compact = false) {
  const factor = compact ? 0.5 : 1;
  const edge = 1024 * factor;
  const atlas = createSurface ? createSurface(edge, edge) : document.createElement('canvas');
  if (!createSurface) atlas.width = atlas.height = edge;
  const c = atlas.getContext('2d')!;
  if (compact) c.scale(factor, factor);
  function tile(id: number, paint: (ctx: Brush) => void) {
    const x = (id % 4) * 256,
      y = Math.floor(id / 4) * 256;
    c.save();
    c.translate(x + 128, y + 128);
    paint(c);
    c.restore();
    const [left, top, width, height] = combatRects[id];
    const sx = (x + left) * factor,
      sy = (y + top) * factor;
    const sw = width * factor,
      sh = height * factor;
    return (ctx: Brush, cx: number, cy: number, w: number, h = w) =>
      ctx.drawImage(
        atlas,
        sx,
        sy,
        sw,
        sh,
        cx + w * ((left - 128) / 256),
        cy + h * ((top - 128) / 256),
        w * (width / 256),
        h * (height / 256),
      );
  }
  const red = tile(0, (g) => liquid(g, false)),
    white = tile(1, (g) => liquid(g, true));
  const foam = tile(2, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      curl(g, cream, a, 1.23, 47, 85, 6);
      curl(g, cream, a + 0.23, 0.81, 69, 89, 3);
      oval(g, cream, cos(a) * 85, sin(a) * 85, 3);
    }
  });
  // 溅射只在锅沿有像素。复用同一组笔触的轮廓，避免旋转整张透明方图。
  const spray = !compact && typeof Path2D === 'function' && typeof Path2D.prototype?.bezierCurveTo === 'function'
    ? new Path2D() : undefined;
  const splash = tile(3, (g) => {
    for (let i = 0; i < 11; i++) {
      const a = (i * TAU) / 11;
      const x = cos(a) * 110, y = sin(a) * 110, r = 2 + (i % 3);
      const reach = 97 + (i % 3) * 10;
      if (spray) {
        sprayCurl(spray, a, 0.35, 62, reach, 9);
        spray.moveTo(x + r, y);
        spray.arc(x, y, r, 0, TAU);
        sprayCurl(spray, a, 0.55, 82, 92, 6);
      }
      curl(g, cream, a, 0.35, 62, reach, 9);
      oval(g, cream, x, y, r);
      curl(g, cream, a, 0.55, 82, 92, 6);
    }
  });
  const wave = (i: number, fill: string, light: string) =>
    tile(i, (g) => {
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5;
        curl(g, fill, a, 1.48, 49, 103, 27);
        curl(g, light, a + 0.06, 1.32, 68, 104, 11);
        curl(g, '#fffef1', a + 0.27, 1.01, 79, 103, 4.5);
        curl(g, light, a + 0.4, 0.95, 90, 116, 3);
        star(g, cos(a) * 95, sin(a) * 95, 7, cream);
      }
    });
  const mint = wave(4, 'rgba(17,137,115,.43)', '#8dffae'),
    violet = wave(5, 'rgba(136,56,233,.6)', '#f2a4ff');
  const gold = wave(6, 'rgba(249,74,12,.58)', '#ffc338');
  const slash = tile(7, (g) => {
    for (let i = 0; i < 2; i++) {
      const a = i * PI;
      curl(g, 'rgba(54,140,235,.6)', a, 3, 45, 110, 44);
      curl(g, '#64e9ff', a + 0.22, 2.76, 60, 112, 21);
      curl(g, '#fcfffe', a + 0.46, 2.51, 75, 113, 11);
      curl(g, '#e2ffff', a + 0.5, 2.1, 86, 119, 3);
      star(g, 98 * cos(a), 98 * sin(a), 17, cream);
    }
  });
  const fire = tile(8, (g) => streak(g, '#f53c13', '#ffbd2b'));
  const jet = tile(9, (g) => streak(g, '#148dde', '#78ffec'));
  const silk = tile(10, (g) => streak(g, '#df3177', '#ffb34d'));
  function paintSpit(g: Brush) {
    oval(g, '#542018', 0, 0, 122, 11);
    oval(g, '#ffe59a', 0, -1, 121, 6);
    for (let i = -1; i <= 1; i++) {
      g.save();
      g.translate(i * 51, 0);
      g.rotate(0.18 + i * 0.22);
      oval(g, '#55181b', 0, 1, 32, 39);
      oval(g, '#bc3117', 0, 0, 27, 34);
      oval(g, '#ff871b', 1, -8, 25, 23);
      oval(g, '#fff6a1', 3, -20, 14, 5, -0.3);
      oval(g, '#88331b', -4, 6, 4, 18, -0.65);
      g.restore();
    }
  }
  // 同一格上下各存一种烤串，把火尾、签子和星芒合成一次贴图。
  tile(11, (g) => {
    for (let i = 0; i < 2; i++) {
      g.save();
      g.translate(52, i ? 64 : -64);
      g.scale(2, 2);
      g.save();
      g.translate(-31, 0);
      g.scale((i ? 106 : 76) / 256, (i ? 86 : 60) / 256);
      streak(g, '#f53c13', '#ffbd2b');
      g.restore();
      g.save();
      g.translate(1, 0);
      g.scale(49 / 256, 49 / 256);
      paintSpit(g);
      g.restore();
      if (i) star(g, 24, 0, 8, cream);
      g.restore();
    }
  });
  const steam = tile(12, (g) => {
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(32 * k, 98);
      g.bezierCurveTo(-102 + 32 * k, 12, 92 + 32 * k, 0, -8 + 32 * k, -108);
      g.bezierCurveTo(127 + 32 * k, 0, -52 + 32 * k, 24, 32 * k, 98);
      g.fillStyle = k ? 'rgba(255,252,231,.48)' : '#fff9df';
      g.fill();
    }
  });
  const orbitArc = tile(13, (g) => {
    g.translate(-94, 72);
    curl(g, 'rgba(255,195,63,.64)', -1.12, 1.12, 200, 200, 26);
    curl(g, cream, -0.97, 0.97, 208, 208, 7);
  });
  const halo = tile(14, (g) => {
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, 126);
    glow.addColorStop(0, 'rgba(255,255,238,.76)');
    glow.addColorStop(0.35, 'rgba(255,209,109,.46)');
    glow.addColorStop(1, 'rgba(255,170,36,0)');
    oval(g, glow, 0, 0, 126);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      star(g, cos(a) * 84, sin(a) * 84, i % 2 ? 10 : 17, cream);
    }
  });
  const treasure = tile(15, (g) => {
    const box = (x: number, y: number, w: number, h: number, r: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.fill();
    };
    box(-112, -91, 224, 193, 33, '#4d1822');
    box(-103, -82, 206, 174, 28, '#ffa323');
    box(-91, -69, 182, 146, 17, '#a42627');
    box(-88, -66, 176, 72, 13, '#ff5736');
    box(-93, -75, 186, 16, 8, cream);
    box(-104, -8, 208, 23, 6, '#521525');
    box(-104, -15, 208, 15, 4, '#ffdf52');
    for (const x of [-78, 53]) {
      box(x, -77, 25, 163, 7, '#ffb521');
      box(x, -72, 11, 134, 4, cream);
    }
    box(-34, -26, 68, 65, 12, '#601b21');
    box(-27, -22, 54, 52, 8, '#ffdc48');
    oval(g, '#5e1433', 0, 0, 10);
    g.fillStyle = '#5e1433';
    g.fillRect(-5, 0, 10, 19);
    star(g, 70, -65, 32, cream);
  });
  // 两轮齐射可能有不同的范围加成，红白锅各保留最近两种尺寸。范围圈固定在落点，汤面、泡沫和溅射独立运动。
  const rims: { canvas: HTMLCanvasElement; pixels: number; left: number; top: number }[] = [];
  // 原画按菜品序号排在前两行，后两行是进化、命中和首领镜头。
  let art: HTMLImageElement | undefined;
  function paint(ctx: Brush, id: number, x: number, y: number, w: number, h = w) {
    if (!art) return;
    ctx.drawImage(art, (id % 4) * 192, Math.floor(id / 4) * 192, 192, 192, x - w / 2, y - h / 2, w, h);
  }

  function loadArt(image: HTMLImageElement) {
    art = image;
    // 烤串与火尾、沸汤与进化纹样在加载时合成，保持原有逐帧贴图次数。
    c.save();
    for (let i = 0; i < 2; i++) {
      const row = 576 + i * 128;
      c.globalAlpha = 0.96;
      paint(c, i ? 0 : 3, 869, row, 167, 38);
      c.globalAlpha = 0.86;
      paint(c, i ? 15 : 2, 128 + i * 256, 128, 218, 218);
      c.globalAlpha = 0.98;
      paint(c, i ? 9 : 8, i ? 128 : 640, 384, 216);
    }
    c.restore();
    for (const slot of warnings) if (slot) slot.angle = -1;
    for (const rim of rims) if (rim) rim.pixels = 0;
  }

  // 烈火、辣油、茶浪、铁铲、糖丝、金铃。按原有颠勺轨迹取向。
  const trails = [0, 2, 5, 4, 7, 14];
  function dash(ctx: Brush, g: Game, length: number) {
    const id = g.characterId;
    const w = length + 16;
    const u = 1 - g.dashTrail / 0.26;
    if (id === 1 || id === 5) {
      for (let j = 0; j < 3; j++) {
        paint(ctx, trails[id], w * (0.19 + j * 0.29), 0, (id === 5 ? 76 : 52) * (1 + u));
      }
    } else {
      paint(ctx, trails[id], w / 2, 0, w, (id === 3 ? 110 : 84) * (1 - u * 0.4));
    }
  }

  let impacts: HTMLImageElement | undefined;
  // 前八格按主菜顺序，最后一格给收尾和升阶。读图未完成时保留老图集的亮星。
  function burst(ctx: Brush, id: number, x: number, y: number, size: number) {
    if (!impacts) return paint(ctx, 10, x, y, size);
    if (id < 0) id = 8;
    ctx.drawImage(impacts, (id % 3) * 192, Math.floor(id / 3) * 192, 192, 192,
      x - size / 2, y - size / 2, size, size);
  }

  function kitchen(ctx: Brush, g: Game, light: CanvasImageSource) {
    const { x, y } = g.player;
    const heat = g.fever > 0 ? 1 : min(1, g.combo / 100);
    const r = 191 + heat * 30 + 7 * sin(g.clock * 3.6);
    ctx.drawImage(light, x - r, y - r, r * 2, r * 2);
    // 锅气与炭星独立于战斗粒子池，不占用命中火花名额。
    for (let i = 0; i < 7; i++) {
      const u = (g.clock * (0.65 + i * 0.046) + i * 0.41) % 1;
      const drift = sin(i * 2.4 + 3 * u);
      ctx.globalAlpha = sin(PI * u) * (i < 2 ? 0.46 : 0.76);
      if (i < 2) steam(ctx, x + (i ? 12 : -12) + drift * 9, y - 27 - 66 * u, 26 + 20 * u, 46 + 28 * u);
      else halo(ctx, x + (i % 2 ? -1 : 1) * (32 + 40 * u) + drift * 16, y + 7 - 114 * u, 11 + heat * 6);
    }
    ctx.globalAlpha = 1;
  }

  function reaction(ctx: Brush, e: Thing, elapsed: number) {
    if (e.kind === 7 && elapsed < 0.96) {
      const u = elapsed / 0.96;
      ctx.globalAlpha = (1 - u) ** 2;
      burst(ctx, 8, 0, 0, 210 + 360 * u);
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4 + u * 0.65, r = 72 + 180 * (1 - (1 - u) ** 2);
        halo(ctx, cos(a) * r, sin(a) * r - 70 * u, 62);
      }
      ctx.globalAlpha = 1;
    }
    if (elapsed > 0.38) return;
    const big = e.kind === 7 || e.kind === 5 || e.kind === 9;
    const t = elapsed / 0.38;
    if (elapsed < 0.22) {
      const v = elapsed / 0.22;
      ctx.globalAlpha = 1 - v * v;
      burst(ctx, e.impactDish, 0, -e.r * 0.25, e.r * (3 + 2.6 * (1 - (1 - v) ** 3)));
      if (v < 0.56 && !big) burst(ctx, 8, 0, 0, e.r * (2.8 + v));
    }
    ctx.globalAlpha = 1 - t * t;
    if (big) paint(ctx, 14, 0, -e.r, e.r * (2 + 3.5 * t));
    paint(ctx, 11, 0, -e.r * (0.95 + t), (big ? 58 : 36) * (1 + 0.22 * sin(t * PI)));
    ctx.globalAlpha = 1;
  }

  function tasteBursts(ctx: Brush, g: Game, l: number, t: number, r: number, b: number) {
    let flash = 0;
    for (const fx of g.tasteFx) {
      const age = g.clock - fx.at;
      if (age >= 0.6) continue;
      const u = age / 0.6, a = 1 - u;
      const { x, y, kind, target } = fx;
      if (kind !== 'relief' && (x < l - 180 || x > r + 180 || y < t - 180 || y > b + 180)) continue;
      ctx.globalAlpha = a;
      if (kind === 'caramel') {
        const follow = target && target.id === fx.id && target.fire > 0 && !target.leave;
        const dx = follow ? target.x - x : 0, dy = follow ? target.y + target.r - y : 0;
        for (let i = 0; i < 6; i++) {
          const f = i / 5, size = 16 + i * 3;
          const px = x + dx * f + sin(i * 2 + u * 5) * (1 - f) * 54;
          const py = y + dy * f - (1 - f) * (24 + u * 65);
          paint(ctx, 10, px, py, size * 1.6);
          oval(ctx, i % 2 ? '#ffe28b' : '#ff9e20', px, py, 3 + f * 3);
        }
      } else if (kind === 'relief') {
        for (let i = 0; i < 3; i++) {
          const f = min(1, max(0, u * 1.6 - i * 0.11));
          const px = x + (g.player.x - x) * f, py = y + (g.player.y - y) * f - sin(f * PI) * (65 + 30 * i);
          ctx.globalAlpha = min(1, a * 3);
          oval(ctx, '#36f59d', px, py, 10);
          oval(ctx, '#deffcf', px, py, 5);
        }
        if (u < 0.62) continue;
        ctx.globalAlpha = a * 1.8;
        ctx.strokeStyle = '#60ffc1';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(g.player.x, g.player.y, 28 + 105 * (u - 0.62), 0, TAU);
        ctx.stroke();
      } else {
        const nuke = kind === 'nuke', radius = 22 + (1 - a * a) * 114;
        if (nuke) flash = max(flash, 0.12 - u);
        paint(ctx, nuke ? 14 : 5, x, y, radius * 1.65);
        for (let j = 0; j < 2; j++) {
          ctx.strokeStyle = nuke ? (j ? '#ff4786' : '#c888ff') : (j ? '#e2ffff' : '#74eadf');
          ctx.lineWidth = j ? 3 : nuke ? 7 : 13;
          ctx.globalAlpha = a * (nuke || j ? 0.94 : 0.46);
          ctx.beginPath();
          ctx.arc(x, y, radius * (j ? 0.78 : 1), 0, TAU);
          ctx.stroke();
        }
        if (!nuke) for (let i = -1; i <= 1; i++) {
          steam(ctx, x + i * (25 + u * 34), y - 76 * u - (i ? 0 : 22), 36, 80);
          oval(ctx, '#caffff', x + i * 45, y - (i ? 96 : 125) * u, 5);
        }
      }
    }
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = '#280434';
      ctx.fillRect(l, t, r - l, b - t);
    }
    ctx.globalAlpha = 1;
  }

  function focus(ctx: Brush, g: Game, camX: number, camY: number, viewH: number) {
    if (!art) return;
    const shot = g.cameraShot;
    const boss = g.boss;
    if (boss && boss.life > 0 && !boss.leave) {
      if (g.volleyAim !== undefined) {
        ctx.save();
        ctx.strokeStyle = '#ffb553';
        ctx.globalAlpha = 0.76 - g.bossBulletCd * 0.65;
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let lane = -2; lane <= 2; lane++) {
          const a = g.volleyAim + lane * g.volleySpread;
          ctx.moveTo(boss.x, boss.y);
          ctx.lineTo(boss.x + 736 * cos(a), boss.y + 736 * sin(a));
        }
        ctx.stroke();
        ctx.restore();
      }
      const transition = g.bossInvuln / 1.5;
      const reveal = max(0, 1 - boss.age / 0.75);
      const flash = max(reveal, transition);
      ctx.save();
      // 首领出生在视野外，取景框从屏幕边缘向实际来向收束。
      const dx = boss.x - camX, dy = boss.y - camY;
      const factor = flash > 0 ? min(1, 241 / max(1, Math.abs(dx)), max(80, viewH / 2 - 220) / max(1, Math.abs(dy))) : 1;
      ctx.translate(camX + dx * factor, camY + dy * factor);
      if (flash > 0) {
        const v = 1 - flash;
        ctx.globalAlpha = min(1, flash * 3);
        if (transition > 0) {
          gold(ctx, 0, 0, 130 + 330 * (1 - flash ** 3));
          // 两道切光向两侧分开，给首领和聚光灯让出中心。
          ctx.globalAlpha *= 0.65;
          const offset = 56 + 142 * v;
          paint(ctx, 4, -offset, 0, 125 * flash, 92);
          paint(ctx, 4, offset, 0, 125 * flash, 92);
        } else {
          halo(ctx, 0, 0, 210 + 60 * flash);
          paint(ctx, 12, 0, 0, 150 + 240 * flash ** 3);
          if (v < 0.3) burst(ctx, 8, 0, 0, 52 + 290 * v);
        }
        ctx.rotate((1 - flash) * 1.7);
        ctx.globalAlpha = sin(flash * PI) * (transition > 0 ? 0.54 : 0.88);
        paint(ctx, 12, 0, 0, boss.r * (3 + 2 * flash));
        paint(ctx, 13, 0, -boss.r, boss.r * 2.4);
      } else if (boss.fragile > 0) {
        ctx.globalAlpha = 0.8 + 0.2 * sin(g.clock * 12);
        paint(ctx, 13, boss.r * 0.72, -boss.r * 0.68, boss.r * 1.6);
      } else if (g.bossPhase === 2 || shot) {
        ctx.rotate(-g.clock * 1.8);
        ctx.globalAlpha = shot ? 0.85 : 0.52;
        paint(ctx, 12, 0, 0, boss.r * 3.25);
      }
      ctx.restore();
    }
    if (shot && shot.mode !== 'sweep') {
      const u = 1 - max(0, shot.remaining / shot.delay);
      ctx.save();
      applyPose(ctx, shot.x, shot.y, u * 1.5);
      ctx.globalAlpha = 0.18 + u * 0.28;
      paint(ctx, 12, 0, 0, shot.r * 1.94);
      ctx.restore();
    }
  }

  function evolve(ctx: Brush, g: Game) {
    if (g.comboFlash > 0 || g.levelFlash > 0) {
      const level = g.levelFlash > 0;
      const u = 1 - (level ? g.levelFlash / 0.48 : g.comboFlash / 0.42);
      const { x, y } = g.player;
      ctx.globalAlpha = min(1, (1 - u) * 2);
      const ring = level ? mint : gold;
      ring(ctx, x, y, 74 + (level ? 164 : 98 + 26 * g.comboTier) * (1 - (1 - u) ** 3));
      for (let i = 0; i < (level ? 6 : 4 + g.comboTier); i++) {
        const a = i * 2.4, r = 48 + u * 45;
        burst(ctx, 8, x + cos(a) * r, y + sin(a) * r * 0.6 - u * 98, 36 * (1 - u * 0.7));
      }
      ctx.globalAlpha = 1;
    }
    if (g.bond && g.evolutionTime <= 0) {
      const u = 1 - g.bondTime / 1.6;
      const ids = g.bond.dishes;
      const t = min(1, u * 3);
      const gap = 64 + 76 * (1 - t) ** 3;
      const y = g.player.y - 118 - 18 * sin(PI * u);
      ctx.globalAlpha = min(1, t * 3, (1 - u) * 4);
      for (let i = 0; i < ids.length; i++) {
        const x = g.player.x + (i - (ids.length - 1) / 2) * gap;
        gold(ctx, x, y, 82);
        paint(ctx, ids[i], x, y, 55 + 14 * sin(PI * t));
      }
      if (u > 0.26 && u < 0.56) {
        const flash = (u - 0.26) / 0.3;
        ctx.globalAlpha = 1 - flash;
        burst(ctx, 8, g.player.x, y, 96 + 156 * flash);
      }
      ctx.globalAlpha = 1;
    }
    if (g.evolutionTime <= 0) return;
    const u = 1 - g.evolutionTime / 0.74;
    const id = g.evolutionDish;
    ctx.save();
    applyPose(ctx, g.player.x, g.player.y, 1.5 * u);
    ctx.globalAlpha = min(1, (1 - u) * 3);
    paint(ctx, id === 1 || id === 5 ? 9 : 8, 0, 0, 135 + 185 * (1 - (1 - u) ** 3));
    ctx.rotate(-1.5 * u);
    burst(ctx, id, 0, -82 - 68 * u, 112 + 112 * sin(PI * u));
    paint(ctx, id, 0, -82 - 68 * u, 100 + 40 * sin(PI * u));
    if (u < 0.44) {
      ctx.globalAlpha = 1 - u / 0.44;
      paint(ctx, 14, 0, 0, 125 + u * 600);
    }
    ctx.restore();
  }

  let groundMatrix: DOMMatrix | undefined;
  function drawRim(ctx: Brush, cool: boolean, x: number, y: number, size: number, fade: number) {
    const index = cool ? 2 : 0;
    const scale = groundMatrix?.a || ctx.canvas?.width / 750 || 1;
    const pixels = Math.max(1, Math.min(compact ? 256 : 512, Math.round(size * scale)));
    let rim = rims[index];
    if (!rim || rim.pixels !== pixels) {
      const other = rims[index + 1];
      rims[index + 1] = rim;
      rim = rims[index] = other ?? {
        canvas: createSurface ? createSurface(1, 1) : document.createElement('canvas'),
        pixels: 0,
        left: 0,
        top: 0,
      };
      if (rim.pixels !== pixels) {
        // 从原图格的透明留边向外取整。只缩小存储范围，保持像素中心和缩放比例。
        const [l, t, w, h] = waveRect;
        rim.pixels = pixels;
        rim.left = Math.floor((pixels * l) / 256);
        rim.top = Math.floor((pixels * t) / 256);
        rim.canvas.width = Math.ceil((pixels * (l + w)) / 256) - rim.left;
        rim.canvas.height = Math.ceil((pixels * (t + h)) / 256) - rim.top;
        const brush = rim.canvas.getContext('2d')!;
        brush.globalAlpha = 0.24;
        (cool ? mint : gold)(brush, pixels / 2 - rim.left, pixels / 2 - rim.top, pixels);
      }
    }
    ctx.globalAlpha = fade;
    // 原生像素一对一复制范围圈，避免对大面积半透明纹样做第二次插值。
    const m = groundMatrix;
    if (m && m.a === m.d && pixels === Math.round(size * scale)) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(rim.canvas, Math.round(m.e + x * scale - pixels / 2) + rim.left,
        Math.round(m.f + y * scale - pixels / 2) + rim.top);
      ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
      return;
    }
    const unit = size / pixels;
    ctx.drawImage(
      rim.canvas,
      x - size / 2 + rim.left * unit,
      y - size / 2 + rim.top * unit,
      rim.canvas.width * unit,
      rim.canvas.height * unit,
    );
  }

  function pool(
    ctx: Brush,
    x: number,
    y: number,
    r: number,
    age: number,
    life: number,
    id: number,
    cool: boolean,
    evo: boolean,
    splashMul = 1,
    compact = false,
  ) {
    const fade = min(1, life / 0.42),
      impact = min(1, age / 0.32);
    const size =
      2.56 * (evo ? min(81, r * 0.72) : r) * (1 - 0.32 * Math.pow(1 - impact, 6) + 0.035 * sin(impact * TAU));
    const angle = id * 2.4 + age * (cool ? -0.28 : 0.34);
    ctx.save();
    if (evo) drawRim(ctx, cool, x, y, 2.44 * r, fade);
    const wobble = 0.047 * sin(age * 5 + id * 7);
    if (!compact && !groundMatrix) ctx.save();
    applyPose(ctx, x, y, angle, 1 + wobble, 1 - wobble);
    ctx.globalAlpha = fade * (evo ? 0.69 : 0.88);
    (cool ? white : red)(ctx, 0, 0, size);
    // 只简化装饰，保留红白汤底、范围光晕和落地溅射。
    if (!compact) {
      ctx.rotate(age * 1.45);
      ctx.globalAlpha = fade * (0.43 + 0.15 * sin(age * 7 + id));
      foam(ctx, 0, 0, size * (0.88 + 0.13 * sin(age * 6)));
    }
    if (impact < 1) {
      ctx.globalAlpha = fade * (1 - impact) * (evo ? 0.55 : 1);
      const extent = 2.45 * r * splashMul * (0.54 + 0.56 * (1 - (1 - impact) ** 3));
      if (spray && groundMatrix && extent * groundMatrix.a > 184) {
        ctx.scale(extent / 256, extent / 256);
        ctx.fillStyle = cream;
        ctx.fill(spray);
      } else splash(ctx, 0, 0, extent);
    }
    if (compact) {
      ctx.restore();
      return;
    }
    // 直接切回同一落点的世界坐标，省去每口锅内层的状态栈和二次平移。
    const m = groundMatrix;
    if (m) ctx.setTransform(m.a, 0, 0, m.d, m.e + x * m.a, m.f + y * m.d);
    else {
      ctx.restore();
      ctx.translate(x, y);
    }
    const rise = (age * 0.95 + id * 0.34) % 1;
    ctx.globalAlpha = fade * sin(rise * PI) * 0.52;
    steam(ctx, sin(angle * 3) * size * 0.12, -size * (0.05 + rise * 0.4), size * 0.23, size * 0.4);
    const count = evo ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const u = (age * 1.64 + i * 0.383 + id * 0.17) % 1;
      const a = i * 2.4 + angle;
      const d = (size / 2.56) * (0.22 + 0.52 * ((i * 0.37 + id * 0.21) % 1));
      const bx = d * cos(a),
        by = d * sin(a) - u * u * 13;
      const s = (6 + (i % 3) * 2.6) * sin(PI * u);
      ctx.globalAlpha = fade * 0.92;
      oval(ctx, cool ? '#acfffd' : '#ffc138', bx, by, s);
      oval(ctx, cool ? '#56c1bf' : '#ff6a19', bx, by + 1, s * 0.74);
      oval(ctx, '#ffffee', bx - s * 0.28, by - s * 0.31, s * 0.32);
    }
    // 油星沿锅沿抛出，冷汤用细长水滴；只画短促的沸腾高峰。
    for (let i = 0; i < (evo ? 2 : 4); i++) {
      const u = (age * 2.1 + i * 0.38 + id * 0.73) % 1;
      if (u > 0.68) continue;
      const a = i * 2.4 + id * 1.47 + age * 0.46;
      const d = size * (0.33 + 0.19 * u);
      const h = sin((PI * u) / 0.68);
      const dx = cos(a) * d,
        dy = sin(a) * d - 23 * h;
      ctx.globalAlpha = fade * h;
      oval(ctx, cool ? '#76fff4' : '#ff8122', dx, dy, 4, 10 * h, -cos(a) * 0.62);
      oval(ctx, cream, dx, dy + 2, 2.5, 5 * h, -cos(a) * 0.62);
    }
    ctx.restore();
  }
  // 同批落点共享这一帧的旋转和缩放。两色分开，不复用上一帧，也不改变落点层次。
  type Warning = { canvas: HTMLCanvasElement; angle: number; size: number };
  const warnings: Warning[] = [];
  function drawWarning(ctx: Brush, q: Thing, u: number, cool: boolean, base?: DOMMatrix) {
    const paintWave = cool ? mint : gold;
    const angle = u * PI;
    const size = q.r * 2.42 * (1.25 - u * 0.25);
    const side = base ? 2 * Math.ceil(q.r * 2.42 * 1.25 * base.a / 2 + 2) : 0;
    if (!base || compact || base.a !== base.d || side <= 0 || side > 480) {
      ctx.translate(q.tx, q.ty);
      ctx.rotate(angle);
      paintWave(ctx, 0, 0, size);
      return;
    }
    const index = cool ? 1 : 0;
    const slot = warnings[index] ??= {
      canvas: createSurface ? createSurface(1, 1) : document.createElement('canvas'),
      angle: -1, size: 0,
    };
    const { canvas } = slot;
    const pixels = size * base.a;
    if (slot.angle !== angle || slot.size !== pixels || canvas.width !== side) {
      if (canvas.width !== side) canvas.width = canvas.height = side;
      const brush = canvas.getContext('2d')!;
      brush.clearRect(0, 0, side, side);
      brush.save();
      brush.translate(side / 2, side / 2);
      brush.rotate(angle);
      paintWave(brush, 0, 0, pixels);
      brush.restore();
      slot.angle = angle;
      slot.size = pixels;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(canvas, Math.round(base.e + q.tx * base.a) - side / 2,
      Math.round(base.f + q.ty * base.d) - side / 2);
  }
  function toss(ctx: Brush, q: Thing, evo: boolean, l: number, t: number, r: number, b: number, base?: DOMMatrix, soup?: HTMLImageElement) {
    const u = q.age / HOTPOT_FLIGHT;
    const cool = q.mark === 1;
    const pad = q.r * 1.52 + 8;
    if (q.tx >= l - pad && q.tx <= r + pad && q.ty >= t - pad && q.ty <= b + pad) {
      ctx.save();
      ctx.globalAlpha = (0.2 + 0.55 * u) * (evo ? 0.43 : 1);
      drawWarning(ctx, q, u, cool, base);
      ctx.restore();
    }
    const x = q.x,
      y = q.y - sin(u * PI) * 106;
    const v = max(0, u - 0.18),
      dx = x - q.sx - (q.tx - q.sx) * v,
      dy = y - q.sy - (q.ty - q.sy) * v + sin(v * PI) * 106;
    const len = Math.hypot(dx, dy) + 22;
    const trailPad = len + 80;
    if (x < l - trailPad || x > r + trailPad || y < t - trailPad || y > b + trailPad) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    (cool ? jet : fire)(ctx, 14 - len / 2, 0, len, evo ? 91 : 139);
    oval(ctx, cool ? '#47f7d4' : '#ff7315', 0, 0, 16, 14);
    if (soup?.width) ctx.drawImage(soup, -21, -21, 42, 42);
    else {
      oval(ctx, cream, 2, -2, 12, 10);
      oval(ctx, '#fff', 5, -6, 6, 3, 0.32);
    }
    ctx.restore();
  }
  const [sx, sy, sw, sh] = combatRects[11];
  function skewer(ctx: Brush, evo: boolean) {
    ctx.drawImage(
      atlas,
      (768 + sx) * factor,
      ((evo ? 640 : 512) + sy) * factor,
      sw * factor,
      sh * factor,
      -90 + sx / 2,
      -32 + sy / 2,
      sw / 2,
      sh / 2,
    );
  }
  // 每帧仍按弹道年龄取摆动相位。同一时间只用一种等级，进化或重开时复用原画布。
  let noodleSheet: HTMLCanvasElement | undefined;
  let noodleEvo: boolean | undefined;
  function noodles(ctx: Brush, evo: boolean, age: number) {
    const scale = compact ? 1 : 1.5;
    const w = 80 * scale, h = 28 * scale;
    if (!noodleSheet) {
      noodleSheet = createSurface ? createSurface(w * 8, h * 4) : document.createElement('canvas');
      if (!createSurface) { noodleSheet.width = w * 8; noodleSheet.height = h * 4; }
    }
    if (noodleEvo !== evo) {
      const brush = noodleSheet.getContext('2d')!;
      brush.clearRect(0, 0, noodleSheet.width, noodleSheet.height);
      brush.save();
      brush.scale(scale, scale);
      for (let i = 0; i < 32; i++) {
        brush.save();
        brush.translate((i % 8) * 80 + 62, Math.floor(i / 8) * 28 + 14);
        brush.strokeStyle = evo ? '#fff4a5' : '#ffb43b';
        brush.lineWidth = evo ? 5 : 3;
        brush.beginPath();
        for (let j = -1; j <= 1; j++) {
          const y = j * 6, wobble = sin(i * TAU / 32 + j) * 11;
          brush.moveTo(-58, y);
          brush.bezierCurveTo(-44, y + wobble, -25, y - wobble, 6, y);
        }
        brush.stroke();
        if (evo) star(brush, 6, 0, 9, cream);
        brush.restore();
      }
      brush.restore();
      noodleEvo = evo;
    }
    const frame = Math.round(age * 28 * 32 / TAU) & 31;
    ctx.drawImage(noodleSheet, (frame % 8) * w, Math.floor(frame / 8) * h, w, h, -62, -14, 80, 28);
  }
  function orbit(
    ctx: Brush,
    x: number,
    y: number,
    angle: number,
    r: number,
    outer: boolean,
    evo: boolean,
    img: HTMLImageElement,
    base?: DOMMatrix,
  ) {
    if (!base) ctx.save();
    applyPose(ctx, x, y, angle, 1, outer ? -1 : 1, base);
    ctx.globalAlpha = evo ? 0.78 : 0.64;
    orbitArc(ctx, r * 0.47, -r * 0.36, r * 1.28);
    ctx.globalAlpha = 1;
    // 弧线跟随旋转，菜品始终朝上。能读到世界变换时直接定位到圆周上的点。
    if (base) {
      ctx.setTransform(base.a, 0, 0, base.d, base.e + base.a * (x + r * cos(angle)), base.f + base.d * (y + r * sin(angle)));
    } else {
      ctx.translate(r, 0);
      if (outer) ctx.scale(1, -1);
      ctx.rotate(-angle);
    }
    paint(ctx, 1, -16, -5, evo ? 72 : 54);
    if (img?.naturalWidth || img?.width) ctx.drawImage(img, -25, -25, 50, 50);
    else oval(ctx, cream, 0, 0, 16);
    if (evo) star(ctx, 14, -14, 7, cream);
    if (!base) ctx.restore();
  }
  return {
    pool,
    loadArt,
    loadImpacts(image: HTMLImageElement) { impacts = image; },
    kitchen,
    dash,
    focus,
    reaction,
    strike(ctx: Brush, e: Thing) {
      if (e.impact <= 0.044) return;
      const u = (0.18 - e.impact) / (e.impactHeavy ? 0.136 : 0.092);
      if (u >= 1) return;
      const r = min(e.r, 36);
      ctx.globalAlpha = (1 - u * u) * (e.impactHeavy ? 1 : 0.84);
      burst(ctx, e.impactDish, e.impactX, e.impactY - r * 0.32, r * (e.impactHeavy ? 3.7 : 2.7) * (0.85 + u * 0.6));
      if (e.impactHeavy && u < 0.4) paint(ctx, 10, e.impactX, e.impactY, r * 2.6);
      ctx.globalAlpha = 1;
    },
    evolve,
    skewer,
    orbit,
    reward(ctx: Brush, kind: number, phase: number) {
      const lift = sin(phase) * 3.5;
      oval(ctx, 'rgba(0,0,0,.34)', 0, 14, 14 - lift * 0.4, 4.5);
      ctx.translate(0, -lift);
      ctx.save();
      ctx.rotate(phase * 0.35);
      halo(ctx, 0, 0, 86 + lift * 2);
      ctx.restore();
      if (kind === 2) treasure(ctx, 0, 0, 49);
      else {
        ctx.rotate(0.34);
        for (const width of [14, 8]) {
          ctx.strokeStyle = width === 14 ? '#421530' : '#ff4555';
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.arc(0, 0, 12, PI, TAU);
          ctx.stroke();
        }
        for (const x of [-12, 12]) {
          ctx.fillStyle = '#423156';
          ctx.fillRect(x - 7, -1, 14, 14);
          ctx.fillStyle = '#a4efff';
          ctx.fillRect(x - 4, -1, 8, 11);
          ctx.fillStyle = 'white';
          ctx.fillRect(x - 4, -1, 4, 11);
        }
        star(ctx, -11, -9, 6, cream);
      }
    },
    shield(ctx: Brush, r: number, time: number) {
      ctx.save();
      ctx.rotate(time * 0.0012);
      ctx.globalAlpha = 0.84;
      foam(ctx, 0, 0, r * 2.9);
      star(ctx, r * 0.94, 0, 9, '#b7ffff');
      star(ctx, -r * 0.94, 0, 7, '#ecffff');
      ctx.restore();
    },
    residue(ctx: Brush, hz: Game['hazards'][number], time: number) {
      const a = time * 1.7 + hz.x * 0.073 + hz.y * 0.025;
      ctx.globalAlpha *= 0.66;
      const cold = hz.kind === 'tea',
        sugar = hz.kind === 'sugar',
        tofu = hz.kind === 'tofu';
      const ink = cold ? '#aaffea' : sugar ? '#ffdb66' : tofu ? '#dea4ff' : '#ff9042';
      for (let i = 0; i < 3; i++) {
        const v = a + i * 2.4;
        const r = hz.r * (0.5 + 0.24 * sin(v * 1.3));
        const x = r * cos(v),
          y = r * sin(v);
        if (sugar) star(ctx, x, y, 6 + 2 * sin(4 * v), ink);
        else if (cold || tofu) oval(ctx, ink, x, y, 7, 2.5, v + 0.5);
        else oval(ctx, ink, x, y, 3 + sin(v * 3));
      }
    },
    ground(ctx: Brush, g: Game, l: number, t: number, r: number, b: number, reduced = false) {
      groundMatrix = worldTransform(ctx);
      let detailedPools = reduced ? 0 : 4;
      for (const q of g.shots.items) {
        if (q.life <= 0 || (q.kind !== 2 && q.kind !== 6 && q.kind !== 8)) continue;
        const pad = q.r * (q.kind === 2 ? 1.9 : 1.4) + 8;
        if (q.x < l - pad || q.x > r + pad || q.y < t - pad || q.y > b + pad) continue;
        if (q.kind === 2) {
          if (q.age >= HOTPOT_FLIGHT)
            pool(
              ctx,
              q.x,
              q.y,
              q.r,
              q.age - HOTPOT_FLIGHT,
              q.life,
              q.id,
              q.mark === 1,
              g.weapons[2] === 6,
              g.hasBranch(2, 2) ? 1.3 : 1,
              detailedPools-- <= 0,
            );
          continue;
        }
        const dash = q.kind === 8,
          u = min(1, q.age / (dash ? 0.28 : 0.38));
        const size = q.r * 2.44 * (dash ? 1 - 0.7 * (1 - u) ** 3 : 0.25 + 0.75 * u);
        ctx.save();
        applyPose(ctx, q.x, q.y, q.age * 3 + q.id);
        ctx.globalAlpha = 1 - u * u;
        (dash ? gold : g.weapons[6] === 6 ? violet : mint)(ctx, 0, 0, size);
        ctx.globalAlpha *= 0.55;
        splash(ctx, 0, 0, size * 0.91);
        if (!dash) {
          ctx.globalAlpha = (1 - u * u) * (g.weapons[6] === 6 ? 0.95 : 0.67);
          paint(ctx, 6, 0, 0, size * 0.92);
        }
        ctx.restore();
      }
      groundMatrix = undefined;
    },
    air(
      ctx: Brush,
      g: Game,
      icons: HTMLImageElement[],
      l: number,
      t: number,
      r: number,
      b: number,
      reduced = false,
    ) {
      tasteBursts(ctx, g, l, t, r, b);
      if (g.mixTime > 0) {
        const u = 1 - g.mixTime / 0.55;
        ctx.save();
        ctx.translate(g.player.x, g.player.y);
        ctx.globalAlpha = 1 - u * u;
        ctx.strokeStyle = '#ffdb78';
        ctx.lineWidth = 5;
        for (let j = 0; j < 3; j++) {
          const a = u * 4 + j * TAU / 3;
          ctx.beginPath();
          ctx.arc(0, 0, g.mixRadius * (g.cityId === 'chengdu' ? u : 1 - u * 0.68), a, a + 1.8);
          ctx.stroke();
        }
        ctx.restore();
      }
      const base = worldTransform(ctx);
      if (base && g.weapons[1]) ctx.save();
      g.orbit((pt, outer) => {
        const dx = pt.x - g.player.x,
          dy = pt.y - g.player.y;
        orbit(
          ctx,
          g.player.x,
          g.player.y,
          Math.atan2(dy, dx),
          Math.hypot(dx, dy),
          outer,
          g.weapons[1] === 6,
          icons[1],
          base,
        );
      });
      if (base && g.weapons[1]) ctx.restore();
      // 连续烤串共享一次状态保护。遇到其他弹道先恢复，相对层次不变。
      let batch = false;
      for (const q of g.shots.items) {
        if (q.life <= 0 || q.kind === 6 || q.kind === 8) continue;
        if (batch && q.kind !== 0) {
          ctx.restore();
          batch = false;
        }
        if (q.kind === 2) {
          if (q.age < HOTPOT_FLIGHT) toss(ctx, q, g.weapons[2] === 6, l, t, r, b, base, g.cityId !== 'hangzhou' ? icons[2] : undefined);
          continue;
        }
        const pad = q.kind === 0 ? 96 : q.kind === 4 ? q.r * 1.9 + 8 : q.r + 116;
        if (q.x < l - pad || q.x > r + pad || q.y < t - pad || q.y > b + pad) continue;
        const evo = g.weapons[q.kind] === 6;
        if (!batch) ctx.save();
        batch = !!base && q.kind === 0;
        applyPose(ctx, q.x, q.y, q.angle, 1, 1, batch ? base : undefined);
        const img = icons[q.kind];
        const size = q.r * (q.kind === 3 ? 2.5 : 2.1);
        if (q.kind === 0) {
          // 密集齐射时留出车身轮廓。
          ctx.globalAlpha = min(1, 0.24 + q.age * 7);
          if (g.cityId === 'wuhan') noodles(ctx, evo, q.age); else skewer(ctx, evo);
        } else if (q.kind === 3 || q.kind === 4) {
          if (q.kind === 3) {
            fire(ctx, -27, 0, 78, 106);
            paint(ctx, evo ? 0 : 3, -28, 0, evo ? 105 : 74, evo ? 55 : 32);
            ctx.rotate(q.age * 10);
          } else {
            ctx.rotate(q.age * (q.power ? -13 : 13));
            slash(ctx, 0, 0, q.r * 2.6);
            if (evo) gold(ctx, 0, 0, q.r * 1.95);
            paint(ctx, 4, 0, 0, q.r * (evo ? 3.1 : 2.65));
          }
          if (img?.naturalWidth || img?.width) ctx.drawImage(img, -size / 2, -size / 2, size, size);
          else oval(ctx, cream, 0, 0, q.r * 0.6);
        } else if (q.kind === 5) {
          const w = g.hasBranch(5, 1) ? (evo ? 38 : 28) : evo ? 28 : 19;
          const flow = q.age * 22;
          ctx.globalAlpha = min(1, q.life * 12, q.age * 25);
          ctx.translate(27, 0);
          const length = max(1, q.r - 27);
          const egg = g.cityId === 'wuhan';
          if (egg) {
            ctx.fillStyle = '#ffba4b88';
            ctx.fillRect(0, -w * 0.65, length, w * 1.3);
          } else {
            jet(ctx, length * 0.5, 0, length, w * 6);
            paint(ctx, 5, length / 2, 0, length, w * (2.1 + 0.3 * sin(flow)));
          }
          if (evo) paint(ctx, 9, length, 0, w * (1.7 + 0.15 * sin(flow)));
          for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(length * 0.28, i * w * sin(flow), length * 0.72, -i * w * cos(flow), length, 0);
            ctx.strokeStyle = egg ? (i === 1 ? '#fff6de' : '#ffe275') : i === 1 ? '#d2ffff' : '#64eaff';
            ctx.lineWidth = evo ? 4 : 2;
            ctx.stroke();
          }
          for (let j = 0; j < (reduced ? 1 : 5); j++) {
            const u = (q.age * 2 + j * 0.2) % 1;
            star(ctx, length * u, w * 0.45 * sin(u * 13 + flow), 3 + u * 5, '#fff');
          }
          star(ctx, length, 0, w * 0.8 + 4 * sin(flow), '#fff');
        } else if (q.kind === 7) {
          for (let j = reduced ? 1 : 3; j > 0; j--) {
            const y = sin(q.age * 16 - j * 0.82) * 8;
            ctx.globalAlpha = 1 - 0.18 * j;
            silk(ctx, -j * 20, y, 50, (evo ? 140 : 96) - j * 18);
            star(ctx, -j * 20, y + 9, 7 - j, cream);
          }
          ctx.globalAlpha = 1;
          paint(ctx, 7, -23, 0, evo ? 108 : 81, 50 + 10 * sin(q.age * 16));
          const s = evo ? 66 : 48;
          if (img?.naturalWidth || img?.width) ctx.drawImage(img, -s / 2, -s / 2, s, s);
          else star(ctx, 0, 0, s / 2, cream);
        }
        if (!batch) ctx.restore();
      }
      if (batch) ctx.restore();
    },
  };
}

// 沿速度方向拉出尖尾，避免每颗粒子切换画布变换。
export function drawShard(
  ctx: Brush,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  color: string,
  life: number,
) {
  const k = life * 0.061;
  const dx = vx * k,
    dy = vy * k;
  const w = size * 0.46 * life;
  const norm = w / (Math.hypot(dx, dy) || 1);
  const nx = -dy * norm,
    ny = dx * norm;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - dx, y - dy);
  ctx.lineTo(x + nx, y + ny);
  ctx.lineTo(x + dx * 0.45, y + dy * 0.45);
  ctx.lineTo(x - nx, y - ny);
  ctx.fill();
  if (life > 0.46) oval(ctx, '#fffadf', x, y, w * 0.62);
}
