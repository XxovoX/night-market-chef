import { buffArrowTag } from './renderer';
import type { Game, Thing } from '../assets/scripts/game';
import { TAU } from '../assets/scripts/data/constants';

export function isCharging(e: Thing) {
  return (e.kind === 4 || (e.kind === 7 && e.dash > 0)) && e.wait > 0 && e.leave <= 0;
}

export function guestDrawPadding(e: Thing, charging: boolean) {
  if (charging) return 460;
  if (e.kind === 2 && e.wait > 0) return 200;
  return e.kind < 5 && !e.mark && !e.taunt && !e.leave ? 76 : 170;
}

// 同一张透明底图保留两种深浅，按实体脚下尺寸缩放。
const webCanvas = () => document.createElement('canvas');
let shadows: HTMLCanvasElement | undefined;
function shadowSheet(create: () => HTMLCanvasElement) {
  if (shadows) return shadows;
  const sheet = create();
  sheet.width = 128;
  sheet.height = 112;
  const c = sheet.getContext('2d')!;
  for (let i = 0; i < 2; i++) {
    c.fillStyle = i ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.26)';
    c.beginPath();
    c.ellipse(64, 28 + i * 56, 60, 24, 0, 0, TAU);
    c.fill();
  }
  return (shadows = sheet);
}

export function drawShadows(
  ctx: CanvasRenderingContext2D,
  game: Game,
  orbs: boolean,
  left: number,
  top: number,
  right: number,
  bottom: number,
  create: () => HTMLCanvasElement = webCanvas,
) {
  const items = orbs ? game.loot.items : game.guests.items;
  const sheet = shadowSheet(create);
  for (const e of items) {
    if (e.life <= 0 || (orbs ? e.kind > 1 : e.leave > 0)) continue;
    if (e.x < left - 60 || e.x > right + 60 || e.y < top - 75 || e.y > bottom + 12) continue;
    const big = e.power >= 8;
    const lift = !orbs && e.kind !== 8 && Math.floor((e.age * 6.2 + e.id * 0.7) % 2) === 0;
    const radius = lift ? e.r * (1 - 2.4 * 0.035) : e.r;
    const y = e.y + (orbs ? (big ? 9 : 7) : e.r * 0.84);
    const rx = orbs ? (big ? 10.5 : 8) : radius * 0.85;
    const ry = orbs ? (big ? 4 : 3.2) : radius * 0.34;
    ctx.drawImage(sheet, 4, orbs ? 4 : 60, 120, 48, e.x - rx, y - ry, rx * 2, ry * 2);
  }
}

// 一次合并平移、旋转和镜像。兼容只提供基础变换的小游戏画布。
export function worldTransform(ctx: CanvasRenderingContext2D) {
  if (typeof ctx.getTransform !== 'function' || typeof ctx.setTransform !== 'function') return;
  try {
    const m = ctx.getTransform();
    if (m && m.b === 0 && m.c === 0 && Number.isFinite(m.a + m.d + m.e + m.f)) return m;
  } catch {
    // 部分宿主有方法但未实现，继续用相对变换。
  }
}

export function applyPose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  sx = 1,
  sy = 1,
  base?: DOMMatrix,
) {
  if (base) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    ctx.setTransform(
      base.a * c * sx,
      base.d * s * sx,
      -base.a * s * sy,
      base.d * c * sy,
      base.e + base.a * x,
      base.f + base.d * y,
    );
  } else if (typeof ctx.transform === 'function') {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    ctx.transform(c * sx, s * sx, -s * sy, c * sy, x, y);
  } else {
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  }
}

export function makeBubbleCache(create: () => HTMLCanvasElement) {
  const cache = new Map<string, HTMLCanvasElement>();
  let limit = 48;
  const draw = (
    ctx: CanvasRenderingContext2D,
    label: string,
    large: boolean,
    boss: boolean,
    y: number,
    x = 0,
    taunt = false,
  ) => {
    const key = (taunt ? 'T' : boss ? 'B' : large ? 'L' : 'S') + label;
    let tile = cache.get(key);
    if (!tile) {
      if (cache.size >= limit) {
        const first = cache.keys().next().value!;
        tile = cache.get(first)!;
        cache.delete(first);
      } else tile = create();
      const g = tile.getContext('2d')!;
      g.font = large ? 'bold 12px "PingFang SC", sans-serif' : 'bold 11px "PingFang SC", sans-serif';
      const w = Math.ceil(g.measureText(label).width) + 14;
      tile.width = (w + 4) * 2;
      tile.height = taunt ? 48 : 46;
      g.scale(2, 2);
      g.fillStyle = boss ? 'rgba(255,224,102,0.96)' : 'rgba(255,250,240,0.94)';
      g.strokeStyle = '#2d1814';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(2, 2, w, taunt ? 20 : 19, taunt ? 8 : 9);
      g.fill();
      g.stroke();
      g.fillStyle = '#2d1814';
      g.font = large
        ? 'bold 12px "PingFang SC", sans-serif'
        : taunt
          ? 'bold 11px "PingFang SC", sans-serif'
          : 'bold 10.5px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(label, 2 + w / 2, taunt ? 16 : 15.5);
      cache.set(key, tile);
    }
    ctx.drawImage(tile, x - tile.width / 4, y - 2, tile.width / 2, tile.height / 2);
  };
  return Object.assign(draw, {
    clear(compact = false) {
      limit = compact ? 16 : 48;
      for (const tile of cache.values()) tile.width = tile.height = 1;
      cache.clear();
    },
  });
}

type Sprite = { canvas: HTMLCanvasElement; w: number; h: number };

// 延迟到首张飘字再创建画布，保证小游戏首张画布留给主画面。
export function makeTextCache(create: () => HTMLCanvasElement) {
  const cache = new Map<string, Sprite>();
  let limit = 180;
  const get = (label: string, color: string, tier: 'crit' | 'dmg' | 'praise') => {
    const key = tier + '|' + color + '|' + label;
    const hit = cache.get(key);
    if (hit) return hit;
    let sprite: Sprite | undefined;
    if (cache.size >= limit) {
      const oldest = cache.keys().next().value!;
      sprite = cache.get(oldest);
      cache.delete(oldest);
    }
    const canvas = sprite ? sprite.canvas : create();
    const probe = canvas.getContext('2d')!;
    const size = tier === 'crit' ? 22 : tier === 'dmg' ? 16 : 18;
    const stroke = tier === 'crit' ? 5 : 4;
    const font = '900 ' + size + 'px "PingFang SC", sans-serif';
    probe.font = font;
    const w = Math.max(24, Math.ceil(probe.measureText(label).width) + (stroke + 6) * 2);
    const h = Math.ceil(size * 1.45) + stroke + 6;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1b0f16';
    ctx.lineWidth = stroke;
    ctx.strokeText(label, w / 2, h / 2);
    ctx.fillStyle = color;
    ctx.fillText(label, w / 2, h / 2);
    const entry = sprite ?? { canvas, w, h };
    entry.w = w;
    entry.h = h;
    cache.set(key, entry);
    return entry;
  };
  return Object.assign(get, {
    clear(compact = false) {
      limit = compact ? 64 : 180;
      for (const { canvas } of cache.values()) canvas.width = canvas.height = 1;
      cache.clear();
    },
  });
}

const VIEW_W = 750;
export function drawOffscreenArrows(
  ctx: CanvasRenderingContext2D,
  game: Game,
  now: number,
  camX: number,
  camY: number,
  viewH: number,
) {
  const minX = 44;
  const maxX = VIEW_W - 44;
  const minY = 178;
  const maxY = viewH - 96;
  const cx = VIEW_W / 2;
  const cy = viewH / 2;
  const pulse = 1 + Math.sin(now * 0.008) * 0.08;

  function draw(x: number, y: number, color: string, tag: string) {
    const spx = x - camX + cx;
    const spy = y - camY + cy;
    if (spx >= 24 && spx <= VIEW_W - 24 && spy >= 132 && spy <= viewH - 44) return;
    const ang = Math.atan2(spy - cy, spx - cx);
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
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = color;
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
    ctx.fillStyle = 'rgba(26, 17, 13, 0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff7e6';
    ctx.font = '900 13px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, 0, 1);
    ctx.restore();
  }
  for (const e of game.guests.items) {
    if (e.life <= 0 || e.leave > 0) continue;
    if (e.mark >= 2) draw(e.x, e.y, e.mark === 2 ? '#ef4444' : e.mark === 3 ? '#ffd65a' : '#86efac', '评');
    else if (e.kind === 6) draw(e.x, e.y, '#fb923c', '猫');
    else if (e.kind === 9) draw(e.x, e.y, '#ffe066', '探');
    else if (e.kind === 5) draw(e.x, e.y, '#ff8a3d', '胃');
    else if (e.kind === 7) draw(e.x, e.y, '#ef4444', '博');
  }
  for (const l of game.loot.items) {
    if (l.life <= 0) continue;
    if (l.kind === 2) draw(l.x, l.y, '#ffd65a', '礼');
    else if (l.kind === 3) draw(l.x, l.y, '#f87171', '磁');
    else if (l.kind === 5 && l.next > 0) draw(l.x, l.y, '#fb923c', buffArrowTag(l.label));
  }
}
