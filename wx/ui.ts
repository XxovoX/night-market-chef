/**
 * 微信小游戏 Canvas 2D 即时模式 UI 基础层：
 * 统一暖夜色板、圆角路径、文本测量/换行、按钮、点击热区、滚动视口与 Toast。
 * 每帧绘制时顺带登记热区，触摸按下/抬起后按热区派发，无需维护节点树。
 */
import { FONTS, getMetrics, VIEW_W } from './env';
import { PRIMARY_BUTTON } from '../web/meta';

export const C = {
  bg: '#14100e',
  surface: '#231c18',
  surfaceSoft: '#2d241f',
  surfaceHover: '#3a2e27',
  ink: '#f6f1ea',
  muted: '#a89d93',
  faint: '#7c7269',
  accent: '#e85a2a',
  accentHover: '#f26b3d',
  accentSoft: 'rgba(232,90,42,0.16)',
  accentInk: '#ff9e75',
  gold: '#ffd65a',
  warm: '#ff8a3d',
  red: '#c9372c',
  green: '#34c759',
  okInk: '#6ee798',
  panel: 'rgba(31,24,21,0.97)',
  panelSoft: 'rgba(38,30,26,0.94)',
  border: 'rgba(255,228,196,0.14)',
  borderSoft: 'rgba(255,228,196,0.09)',
  dim: 'rgba(10,8,7,0.72)',
  paper: '#faf7f0',
  paperInk: '#181818',
  paperMuted: '#6a6a6a',
  paperTag: '#f7e4d7',
  paperTagInk: '#b42e22',
  paperLine: 'rgba(24,24,24,0.14)',
  glass: 'rgba(20,16,14,0.86)',
};

export const W = VIEW_W;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Hot extends Rect {
  onTap: () => void;
  clip?: Rect;
  defer?: boolean;
}

interface ScrollView extends Rect {
  contentH: number;
  off: number;
}

type Family = 'display' | 'sans' | 'mono';

export const ui = {
  ctx: null as unknown as CanvasRenderingContext2D,
  H: 1200,
  now: 0,
  safeTop: 0,
  safeRight: 0,
  hot: [] as Hot[],
  scrollViews: {} as Record<string, ScrollView>,
  scrollContent: {} as Record<string, number>,
  scrollOff: {} as Record<string, number>,
  scrollStart: {} as Record<string, boolean>,
  curScroll: null as null | (ScrollView & { key: string }),
  pending: null as null | { r: Hot; sx: number; sy: number; moved: boolean },
  scrollDrag: null as null | { key: string; sx: number; sy: number; startOff: number },
  toastMsg: '',
  toastUntil: 0,
  toastY: 0,
};

const widthCache = new Map<string, number>();

export function initUI(ctx: CanvasRenderingContext2D) {
  ui.ctx = ctx;
  // 部分旧基础库缺 roundRect，补一个等价实现，保证复用自 polish.ts / web/receipt.ts 的绘制代码零改动运行
  const proto = Object.getPrototypeOf(ctx);
  if (proto && typeof proto.roundRect !== 'function') {
    proto.roundRect = function (x: number, y: number, w: number, h: number, r: number | number[]) {
      const rad = Array.isArray(r) ? r[0] || 0 : r || 0;
      const rr = Math.max(0, Math.min(rad, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
    };
  }
}

export function setViewport(H: number, safeTop: number, safeRight: number) {
  ui.H = H;
  ui.safeTop = safeTop;
  ui.safeRight = safeRight;
}

export function beginFrame(now: number) {
  ui.now = now;
  ui.hot.length = 0;
  ui.scrollViews = {};
  ui.curScroll = null;
  ui.toastY = 0;
}

// ===== 基础绘制 =====

export function rrPath(x: number, y: number, w: number, h: number, r: number) {
  const ctx = ui.ctx;
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function fillRR(x: number, y: number, w: number, h: number, r: number, color: string) {
  if (w <= 0 || h <= 0) return;
  ui.ctx.fillStyle = color;
  rrPath(x, y, w, h, r);
  ui.ctx.fill();
}

export function strokeRR(x: number, y: number, w: number, h: number, r: number, color: string, lineWidth = 2) {
  if (w <= 0 || h <= 0) return;
  ui.ctx.strokeStyle = color;
  ui.ctx.lineWidth = lineWidth;
  rrPath(x, y, w, h, r);
  ui.ctx.stroke();
}

export function fillRect(x: number, y: number, w: number, h: number, color: string) {
  ui.ctx.fillStyle = color;
  ui.ctx.fillRect(x, y, w, h);
}

export function fontStr(size: number, weight: number | string = 500, family: Family = 'sans'): string {
  return `${weight} ${size}px ${FONTS[family]}`;
}

export function measure(text: string, size: number, weight: number | string = 500, family: Family = 'sans'): number {
  const key = `${size}|${weight}|${family}|${text}`;
  const hit = widthCache.get(key);
  if (hit !== undefined) return hit;
  const ctx = ui.ctx;
  ctx.font = fontStr(size, weight, family);
  const w = ctx.measureText(text).width;
  if (widthCache.size > 1200) widthCache.clear();
  widthCache.set(key, w);
  return w;
}

export interface TextOpts {
  size?: number;
  weight?: number | string;
  family?: Family;
  color?: string;
  align?: 'left' | 'center' | 'right';
  baseline?: CanvasTextBaseline;
  alpha?: number;
  shadow?: boolean;
  maxWidth?: number;
}

export function text(str: string, x: number, y: number, opts: TextOpts = {}) {
  if (!str) return;
  const ctx = ui.ctx;
  const size = opts.size ?? 26;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = (opts.alpha ?? 1) * prevAlpha;
  ctx.font = fontStr(size, opts.weight ?? 500, opts.family ?? 'sans');
  ctx.fillStyle = opts.color ?? C.ink;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'middle';
  if (opts.shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.fillText(str, x, y, opts.maxWidth);
    ctx.restore();
  } else {
    ctx.fillText(str, x, y, opts.maxWidth);
  }
  ctx.globalAlpha = prevAlpha;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

export function wrapLines(str: string, maxW: number, size: number, weight: number | string = 500, family: Family = 'sans'): string[] {
  const ctx = ui.ctx;
  ctx.font = fontStr(size, weight, family);
  const out: string[] = [];
  for (const block of String(str).split('\n')) {
    if (!block) {
      out.push('');
      continue;
    }
    let line = '';
    let lineW = 0;
    for (const ch of block) {
      const w = ctx.measureText(ch).width;
      if (line && lineW + w > maxW) {
        out.push(line);
        line = ch;
        lineW = w;
      } else {
        line += ch;
        lineW += w;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/** 绘制换行段落，返回占用高度 */
export function para(str: string, x: number, y: number, maxW: number, opts: TextOpts & { lineH?: number } = {}): number {
  const size = opts.size ?? 26;
  const lineH = opts.lineH ?? Math.round(size * 1.42);
  const lines = wrapLines(str, maxW, size, opts.weight ?? 500, opts.family ?? 'sans');
  const startY = y + lineH / 2;
  lines.forEach((ln, i) => {
    text(ln, opts.align === 'center' ? x + maxW / 2 : opts.align === 'right' ? x + maxW : x, startY + i * lineH, opts);
  });
  return lines.length * lineH;
}

export function drawImg(img: any, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!img) return;
  const ready = (img.naturalWidth || img.width || 0) > 0 && (img.naturalHeight || img.height || 0) > 0;
  if (!ready) return;
  const ctx = ui.ctx;
  const prev = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = prev * alpha;
  ctx.drawImage(img, x, y, w, h);
  ctx.globalAlpha = prev;
}

export function iconCenter(img: any, cx: number, cy: number, size: number, alpha = 1) {
  drawImg(img, cx - size / 2, cy - size / 2, size, size, alpha);
}

// ===== 热区与滚动 =====

export function hot(x: number, y: number, w: number, h: number, onTap: () => void, opts: { defer?: boolean } = {}) {
  const sc = ui.curScroll;
  if (sc) {
    // 滚动内容整体上移 off，热区换算回屏幕坐标供命中测试
    ui.hot.push({ x, y: y - sc.off, w, h, onTap, clip: { x: sc.x, y: sc.y, w: sc.w, h: sc.h }, defer: opts.defer ?? true });
  } else {
    ui.hot.push({ x, y, w, h, onTap, defer: opts.defer ?? false });
  }
}

/** 吞掉点击但不做任何事（面板底板 / 遮罩层内部） */
export const swallow = () => {};

export function beginScroll(key: string, x: number, y: number, w: number, h: number): number {
  const ctx = ui.ctx;
  const contentH = ui.scrollContent[key] ?? 0;
  const maxOff = Math.max(0, contentH - h);
  const off = Math.max(0, Math.min(maxOff, ui.scrollOff[key] || 0));
  ui.scrollOff[key] = off;
  ui.curScroll = { key, x, y, w, h, contentH: Math.max(contentH, h), off };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(0, -off);
  ui.scrollStart[key] = true;
  return off;
}

export function endScroll(key: string, contentH: number) {
  const ctx = ui.ctx;
  const view = ui.curScroll;
  ctx.restore();
  ui.curScroll = null;
  if (!view) return;
  const maxOff = Math.max(0, contentH - view.h);
  const off = Math.max(0, Math.min(maxOff, ui.scrollOff[key] || 0));
  ui.scrollOff[key] = off;
  ui.scrollViews[key] = { x: view.x, y: view.y, w: view.w, h: view.h, contentH, off };
  ui.scrollContent[key] = contentH;
  if (contentH > view.h + 4) {
    const trackH = view.h - 16;
    const thumbH = Math.max(36, (view.h / contentH) * trackH);
    const thumbY = view.y + 8 + (maxOff > 0 ? (off / maxOff) * (trackH - thumbH) : 0);
    fillRR(view.x + view.w - 8, view.y + 8, 4, trackH, 2, 'rgba(255,228,196,0.10)');
    fillRR(view.x + view.w - 8, thumbY, 4, thumbH, 2, 'rgba(255,214,90,0.55)');
  }
}

export function scrollTop(key: string) {
  ui.scrollOff[key] = 0;
}

function hitAt(px: number, py: number): Hot | null {
  for (let i = ui.hot.length - 1; i >= 0; i--) {
    const r = ui.hot[i];
    if (px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) continue;
    if (r.clip) {
      if (px < r.clip.x || px > r.clip.x + r.clip.w || py < r.clip.y || py > r.clip.y + r.clip.h) continue;
    }
    return r;
  }
  return null;
}

function scrollViewAt(px: number, py: number): string | null {
  for (const key of Object.keys(ui.scrollViews)) {
    const v = ui.scrollViews[key];
    if (v.contentH > v.h + 2 && px >= v.x && px <= v.x + v.w && py >= v.y && py <= v.y + v.h) return key;
  }
  return null;
}

/** UI 指针按下：返回 true 表示由 UI 消费（不进入摇杆/场景）；否则 false */
export function uiDown(px: number, py: number): boolean {
  const r = hitAt(px, py);
  const svKey = scrollViewAt(px, py);
  // 可滚动视口内：只有滚动项（defer 热区）优先响应点击；底板吞点击热区不得阻断拖动滚动
  if (r && (r.defer || !svKey)) {
    if (r.defer) {
      ui.pending = { r, sx: px, sy: py, moved: false };
      ui.scrollDrag = null;
    } else {
      r.onTap();
    }
    return true;
  }
  if (svKey) {
    ui.scrollDrag = { key: svKey, sx: px, sy: py, startOff: ui.scrollOff[svKey] || 0 };
    ui.pending = null;
    return true;
  }
  return false;
}

export function uiMove(px: number, py: number) {
  if (ui.pending && !ui.pending.moved) {
    if (Math.hypot(px - ui.pending.sx, py - ui.pending.sy) > 12) {
      ui.pending.moved = true;
      const key = scrollViewAt(ui.pending.sx, ui.pending.sy);
      if (key) {
        ui.scrollDrag = { key, sx: ui.pending.sx, sy: ui.pending.sy, startOff: ui.scrollOff[key] || 0 };
      }
    }
  }
  if (ui.scrollDrag) {

    const { key, sx, sy, startOff } = ui.scrollDrag;
    const v = ui.scrollViews[key];
    if (!v) return;
    const maxOff = Math.max(0, v.contentH - v.h);
    const off = Math.max(0, Math.min(maxOff, startOff - (py - sy)));
    ui.scrollOff[key] = off;
    void sx;
  }
}

export function uiUp() {
  if (ui.pending && !ui.pending.moved) {
    const r = ui.pending.r;
    ui.pending = null;
    r.onTap();
  }
  ui.pending = null;
  ui.scrollDrag = null;
}

export function uiCancel() {
  ui.pending = null;
  ui.scrollDrag = null;
}

// ===== Toast =====

export function toast(msg: string, dur = 2200) {
  ui.toastMsg = msg;
  ui.toastUntil = ui.now + dur;
}

export function drawToast() {
  if (!ui.toastMsg || ui.now > ui.toastUntil) return;
  const left = ui.toastUntil - ui.now;
  const alpha = Math.min(1, left / 220);
  const ctx = ui.ctx;
  const size = 24;
  const tw = measure(ui.toastMsg, size, 600, 'sans');
  const w = Math.min(W - 48, tw + 56);
  const h = 56;
  const x = (W - w) / 2;
  const y = ui.toastY > 0 ? ui.toastY : ui.safeTop + 72;
  ctx.save();
  ctx.globalAlpha = alpha;
  fillRect(x + 2, y + 4, w, h, 'rgba(0,0,0,0.45)');
  fillRect(x, y, w, h, 'rgba(24,18,15,0.96)');
  ctx.strokeStyle = 'rgba(255,214,90,0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  text(ui.toastMsg, W / 2, y + h / 2 + 1, { size, weight: 600, color: '#fff6e6', align: 'center', maxWidth: w - 40 });
  ctx.restore();
}

// ===== 通用组件 =====

export type BtnKind = 'primary' | 'secondary' | 'ghost' | 'gold' | 'reward' | 'danger';

export interface ButtonOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  kind?: BtnKind;
  size?: number;
  icon?: any;
  disabled?: boolean;
  alpha?: number;
  onTap?: () => void;
}

export function button(o: ButtonOpts): boolean {
  const kind = o.kind ?? 'primary';
  const ctx = ui.ctx;
  const disabled = !!o.disabled;
  const alpha = (o.alpha ?? 1) * (disabled ? 0.42 : 1);
  const r = Math.min(24, o.h / 2);
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (kind === 'primary') {
    const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, PRIMARY_BUTTON.top);
    g.addColorStop(1, PRIMARY_BUTTON.bottom);
    fillRR(o.x, o.y, o.w, o.h, r, g as unknown as string);
    strokeRR(o.x + 1, o.y + 1, o.w - 2, o.h - 2, r - 1, 'rgba(255,214,150,0.35)', 2);
  } else if (kind === 'gold') {
    const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, '#ffe27a');
    g.addColorStop(1, '#f5b93c');
    fillRR(o.x, o.y, o.w, o.h, r, g as unknown as string);
    strokeRR(o.x + 1, o.y + 1, o.w - 2, o.h - 2, r - 1, 'rgba(255,248,214,0.6)', 2);
  } else if (kind === 'reward') {
    const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, '#ffbb4d');
    g.addColorStop(1, '#f08c1c');
    fillRR(o.x, o.y, o.w, o.h, r, g as unknown as string);
    strokeRR(o.x + 1, o.y + 1, o.w - 2, o.h - 2, r - 1, 'rgba(255,246,214,0.5)', 2);
  } else if (kind === 'danger') {
    fillRR(o.x, o.y, o.w, o.h, r, '#b4362c');
    strokeRR(o.x, o.y, o.w, o.h, r, 'rgba(255,180,160,0.35)', 2);
  } else if (kind === 'ghost') {
    fillRR(o.x, o.y, o.w, o.h, r, 'rgba(255,255,255,0.05)');
    strokeRR(o.x, o.y, o.w, o.h, r, 'rgba(255,228,196,0.10)', 2);
  } else {
    fillRR(o.x, o.y, o.w, o.h, r, C.surfaceSoft);
    strokeRR(o.x, o.y, o.w, o.h, r, C.border, 2);
  }
  const fg = kind === 'primary' || kind === 'danger' ? '#ffffff' : kind === 'gold' || kind === 'reward' ? '#241218' : kind === 'ghost' ? C.muted : C.ink;
  const size = o.size ?? Math.min(34, Math.max(24, o.h * 0.4));
  if (o.icon) {
    const isz = Math.min(o.h * 0.56, size + 12);
    const tw = measure(o.label, size, 700, 'sans');
    const total = isz + 10 + tw;
    const sx = o.x + (o.w - total) / 2;
    drawImg(o.icon, sx, o.y + (o.h - isz) / 2, isz, isz, 1);
    text(o.label, sx + isz + 10, o.y + o.h / 2 + 1, { size, weight: 700, color: fg });
  } else if (o.sub) {
    text(o.label, o.x + o.w / 2, o.y + o.h / 2 - 12, { size, weight: 700, color: fg, align: 'center', maxWidth: o.w - 24 });
    text(o.sub, o.x + o.w / 2, o.y + o.h / 2 + 16, { size: Math.max(18, size - 10), weight: 500, color: fg, align: 'center', alpha: 0.82, maxWidth: o.w - 24 });
  } else {
    text(o.label, o.x + o.w / 2, o.y + o.h / 2 + 1, { size, weight: 700, color: fg, align: 'center', maxWidth: o.w - 24 });
  }
  ctx.restore();
  if (!disabled && o.onTap) hot(o.x, o.y, o.w, o.h, o.onTap);
  return !disabled;
}

/** 小胶囊标签 */
export function pill(label: string, x: number, y: number, opts: { size?: number; bg?: string; fg?: string; padX?: number; h?: number; weight?: number; icon?: any; align?: 'left' | 'center' | 'right'; alpha?: number } = {}): number {
  const size = opts.size ?? 22;
  const h = opts.h ?? Math.round(size * 1.9);
  const padX = opts.padX ?? Math.round(size * 0.7);
  const tw = measure(label, size, opts.weight ?? 700, 'sans');
  const iw = opts.icon ? size + 8 : 0;
  const w = tw + iw + padX * 2;
  const px = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
  const y0 = y;
  const ctx = ui.ctx;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  fillRR(px, y0, w, h, h / 2, opts.bg ?? 'rgba(22,17,15,0.86)');
  if (opts.icon) drawImg(opts.icon, px + padX, y0 + (h - size) / 2, size, size);
  text(label, px + padX + iw, y0 + h / 2 + 1, { size, weight: opts.weight ?? 700, color: opts.fg ?? C.ink });
  ctx.restore();
  return w;
}

export interface ModalFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  meta?: string;
  onClose: () => void;
  closeLeft?: boolean;
}

/** 画标准弹窗底板 + 头部（标题、右侧信息、固定关闭按钮）并吞掉底板点击；返回内容区域矩形 */
export function modalFrame(o: ModalFrame): Rect {
  const ctx = ui.ctx;
  fillRR(o.x, o.y, o.w, o.h, 32, C.panel);
  strokeRR(o.x, o.y, o.w, o.h, 32, C.border, 2);
  // 顶部暖光装饰
  ctx.save();
  rrPath(o.x, o.y, o.w, o.h, 32);
  ctx.clip();
  const g = ctx.createLinearGradient(0, o.y, 0, o.y + 170);
  g.addColorStop(0, 'rgba(255,138,61,0.13)');
  g.addColorStop(1, 'rgba(255,138,61,0)');
  ctx.fillStyle = g;
  ctx.fillRect(o.x, o.y, o.w, 170);
  ctx.restore();
  hot(o.x, o.y, o.w, o.h, swallow);

  const headH = 104;
  const closeSize = 56;
  const closeX = o.x + o.w - 28 - closeSize;
  const closeY = o.y + (headH - closeSize) / 2;
  if (o.meta) {
    text(o.meta, closeX - 18, o.y + headH / 2 + 1, { size: 24, weight: 600, color: C.muted, align: 'right' });
  }
  text(o.title, o.x + 36, o.y + headH / 2 + 1, { size: 38, weight: 700, family: 'display', color: C.ink, maxWidth: closeX - (o.meta ? 220 : 20) - o.x - 36 });
  // 关闭按钮
  fillRR(closeX, closeY, closeSize, closeSize, 18, 'rgba(255,255,255,0.08)');
  const cx = closeX + closeSize / 2;
  const cy = closeY + closeSize / 2;
  ctx.strokeStyle = C.muted;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 10);
  ctx.lineTo(cx + 10, cy + 10);
  ctx.moveTo(cx + 10, cy - 10);
  ctx.lineTo(cx - 10, cy + 10);
  ctx.stroke();
  ctx.lineCap = 'butt';
  hot(closeX - 6, closeY - 6, closeSize + 12, closeSize + 12, o.onClose);
  // 头部分隔线
  fillRect(o.x + 36, o.y + headH, o.w - 72, 2, 'rgba(255,228,196,0.08)');
  return { x: o.x + 36, y: o.y + headH + 22, w: o.w - 72, h: o.h - headH - 22 - 116 };
}

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

/** 当前视口下弹窗居中矩形 */
export function centeredBox(w: number, maxH: number): Rect {
  const top = Math.max(48, ui.safeTop);
  const h = Math.min(maxH, ui.H - top - 48);
  return { x: (W - w) / 2, y: Math.max(top, (ui.H - h) / 2), w, h };
}

export function getSafe(): { top: number; right: number } {
  const m = getMetrics();
  return { top: m.insets.top, right: m.insets.right };
}
