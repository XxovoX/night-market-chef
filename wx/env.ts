/**
 * 微信 / 抖音小游戏与浏览器同构预览运行环境适配层。
 * 在小游戏（无 DOM/BOM）里补齐 document / window / Image / localStorage / AudioContext，
 * 让现有纯 TS 引擎、polish.ts（粒子池/程序合成音效/BGM）、platform.ts 与 web/receipt.ts 可直接复用。
 */

import { requestImage } from '../web/battle-assets';

declare const wx: any;
declare const tt: any;

const g = globalThis as any;

export const IS_TT: boolean = typeof tt !== 'undefined' && typeof tt.createCanvas === 'function';
export const IS_WX: boolean = !IS_TT && typeof wx !== 'undefined' && typeof wx.createCanvas === 'function';
export const IS_MINIGAME: boolean = IS_WX || IS_TT;
export const miniHost: any = IS_TT ? tt : IS_WX ? wx : null;

export interface SafeInsets {
  top: number;
  right: number;
}

export interface EnvMetrics {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  insets: SafeInsets;
}

let screenCanvas: any = null;
let metrics: EnvMetrics = {
  windowWidth: 390,
  windowHeight: 844,
  pixelRatio: 2,
  insets: { top: 0, right: 0 },
};

function isBrowserPreviewCapsule(): boolean {
  if (IS_MINIGAME) return false;
  try {
    const q = typeof location !== 'undefined' ? location.search : '';
    return q.indexOf('nocapsule') < 0;
  } catch {
    return true;
  }
}

export function readEnvMetrics(): EnvMetrics {
  if (IS_MINIGAME) {
    let win: any = null;
    try {
      win = IS_TT
        ? (typeof tt.getSystemInfoSync === 'function' ? tt.getSystemInfoSync() : null)
        : (typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync());
    } catch {
      win = null;
    }
    const windowWidth = Math.max(1, Number(win && win.windowWidth) || 375);
    const windowHeight = Math.max(1, Number(win && win.windowHeight) || 667);
    const pixelRatio = Math.min(3, Math.max(1, Number(win && win.pixelRatio) || 2));
    let insets: SafeInsets = { top: 0, right: 0 };
    try {
      const rect = typeof miniHost.getMenuButtonBoundingClientRect === 'function' ? miniHost.getMenuButtonBoundingClientRect() : null;
      if (rect && rect.bottom) {
        const k = 750 / windowWidth;
        insets = {
          top: Math.round(rect.bottom * k) + 12,
          right: Math.round((windowWidth - rect.left) * k) + 12,
        };
      }
    } catch {
      insets = { top: 0, right: 0 };
    }
    if (insets.top <= 0) insets.top = Math.round(Math.max(0, (Number(win && win.safeArea && win.safeArea.top) || 24)) * (750 / windowWidth)) + 64;
    return { windowWidth, windowHeight, pixelRatio, insets };
  }
  const windowHeight = Math.max(1, window.innerHeight || 844);
  const windowWidth = Math.min(window.innerWidth || 390, Math.round(windowHeight * 0.6));
  const pixelRatio = Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 2));
  const k = 750 / windowWidth;
  const insets: SafeInsets = isBrowserPreviewCapsule() ? { top: Math.round(80 * k), right: Math.round(97 * k) } : { top: 0, right: 0 };
  return { windowWidth, windowHeight, pixelRatio, insets };
}

export function getMetrics(): EnvMetrics {
  return metrics;
}

export function refreshMetrics(): EnvMetrics {
  metrics = readEnvMetrics();
  return metrics;
}

// ===== 运行时全局补齐（微信小游戏无 window / document）=====

function getCreateCanvas(): () => any {
  if (IS_MINIGAME) return () => (IS_TT ? tt.createCanvas() : wx.createCanvas());
  return () => {
    const c = document.createElement('canvas');
    return c;
  };
}

export const createCanvas = getCreateCanvas();

export function createOffscreenCanvas(width: number, height: number): any {
  const c: any = createCanvas();
  c.width = width;
  c.height = height;
  return c;
}

/** 在浏览器预览里把上屏 canvas 铺满视口 */
function attachBrowserCanvas(c: any) {
  if (IS_MINIGAME) return;
  try {
    c.id = 'wx-preview-canvas';
    c.style.position = 'fixed';
    c.style.inset = '0';
    c.style.width = '100%';
    c.style.height = '100%';
    c.style.display = 'block';
    c.style.touchAction = 'none';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    document.body.style.background = '#0e0c0b';
    document.body.appendChild(c);
  } catch {
    // 忽略
  }
}

// ===== 图片：统一包装 naturalWidth / naturalHeight / complete 供既有渲染代码复用 =====

export function createImage(src?: string, onReady?: (image: any) => void): any {
  if (IS_MINIGAME) {
    const img: any = IS_TT ? tt.createImage() : wx.createImage();
    let loaded = false;
    const patch = (key: string, getter: () => any) => {
      try {
        Object.defineProperty(img, key, { get: getter, configurable: true });
      } catch {
        try {
          img[key] = getter();
        } catch {
          // 忽略
        }
      }
    };
    patch('naturalWidth', () => img.width || 0);
    patch('naturalHeight', () => img.height || 0);
    patch('complete', () => loaded || (img.width || 0) > 0);
    if (src) requestImage(img, src, image => {
      loaded = true;
      onReady?.(image);
    });
    return img;
  }
  const img = new Image();
  return src ? requestImage(img, src, onReady) : img;
}

const spriteCache = new Map<string, any>();

/** 按相对路径懒加载并缓存图片（菜单/图鉴等图标） */
export function sprite(src: string): any {
  let im = spriteCache.get(src);
  if (!im) {
    im = createImage(src);
    spriteCache.set(src, im);
  }
  return im;
}

export function imageReady(img: any): boolean {
  if (!img) return false;
  if (IS_MINIGAME) return (img.naturalWidth || img.width || 0) > 0;
  return !!img.complete && img.naturalWidth > 0;
}

// ===== 存储 =====

export function storageGet(key: string): string | null {
  if (IS_MINIGAME) {
    try {
      const v = miniHost.getStorageSync(key);
      if (v === '' || v === undefined || v === null) return null;
      return typeof v === 'string' ? v : JSON.stringify(v);
    } catch {
      return null;
    }
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(key: string, value: string): void {
  if (IS_MINIGAME) {
    try {
      if (IS_TT) tt.setStorageSync(key, value);
      else wx.setStorageSync(key, value);
    } catch {
      // 存储满或隐私模式
    }
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 存储满或隐私模式
  }
}

// ===== 字体名（initEnv 之后可用）=====

export const FONTS = {
  display: '"Smiley Sans", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans CJK SC", sans-serif',
  sans: '"Geist", "PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans CJK SC", sans-serif',
  mono: '"Geist Mono", "SF Mono", ui-monospace, "PingFang SC", monospace',
};

function initFonts() {
  if (IS_MINIGAME) {
    const tryLoad = (path: string): string => {
      try {
        const fam = IS_TT
          ? (typeof tt.loadFont === 'function' ? tt.loadFont(path) : '')
          : (typeof wx.loadFont === 'function' ? wx.loadFont(path) : '');
        return fam ? `"${fam}", "PingFang SC", sans-serif` : '';
      } catch {
        return '';
      }
    };
    function load(key: keyof typeof FONTS, path: string, retry = true) {
      const family = tryLoad(path);
      if (family) FONTS[key] = family;
      else if (retry) setTimeout(() => load(key, path, false), 250);
    }
    load('display', 'fonts/smiley-sans.ttf');
    load('sans', 'fonts/geist.ttf');
    load('mono', 'fonts/geist-mono.ttf');
    return;
  }
  try {
    const style = document.createElement('style');
    style.textContent =
      '@font-face{font-family:"Smiley Sans";src:url("./fonts/smiley-sans.woff2") format("woff2");font-display:swap}' +
      '@font-face{font-family:"Geist";src:url("./fonts/geist.woff2") format("woff2");font-display:swap}' +
      '@font-face{font-family:"Geist Mono";src:url("./fonts/geist-mono.woff2") format("woff2");font-display:swap}';
    document.head.appendChild(style);
  } catch {
    // 忽略
  }
}

// ===== WebAudio 兼容垫片：微信 wx.createWebAudioContext 缺少的节点工厂自动降级为直通 GainNode =====

function makeGainLike(ctx: any): any {
  const gain = {
    value: 1,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {},
  };
  return {
    gain,
    connect() {
      return undefined;
    },
    disconnect() {},
  };
}

function patchWebAudio(raw: any): any {
  if (!raw) return null;
  try {
    if (raw.state === undefined) {
      Object.defineProperty(raw, 'state', { get: () => 'running', configurable: true });
    }
  } catch {
    // 忽略
  }
  if (typeof raw.resume !== 'function') {
    raw.resume = () => Promise.resolve();
  }
  if (typeof raw.createGain !== 'function') {
    raw.createGain = () => makeGainLike(raw);
  }
  if (typeof raw.createDynamicsCompressor !== 'function') {
    raw.createDynamicsCompressor = () => {
      const g2 = makeGainLike(raw);
      return Object.assign(g2, {
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 1 },
        attack: { value: 0 },
        release: { value: 0 },
      });
    };
  }
  if (typeof raw.createConvolver !== 'function') {
    raw.createConvolver = () => {
      const g2 = makeGainLike(raw);
      return Object.assign(g2, { buffer: null, normalize: true });
    };
  }
  if (typeof raw.createStereoPanner !== 'function') {
    raw.createStereoPanner = () => {
      const g2 = makeGainLike(raw);
      return Object.assign(g2, { pan: { value: 0 } });
    };
  }
  if (typeof raw.createBiquadFilter !== 'function') {
    raw.createBiquadFilter = () => {
      const g2 = makeGainLike(raw);
      return Object.assign(g2, {
        type: 'lowpass',
        frequency: { value: 350, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        Q: { value: 1 },
      });
    };
  }
  return raw;
}

function WxAudioContextShim(this: any) {
  const raw = IS_TT
    ? (typeof tt.createWebAudioContext === 'function' ? tt.createWebAudioContext() : null)
    : (typeof wx.createWebAudioContext === 'function' ? wx.createWebAudioContext() : null);
  return patchWebAudio(raw);
}

// ===== 初始化 =====

export function initEnv(): { canvas: any; ctx: CanvasRenderingContext2D } {
  refreshMetrics();
  if (IS_MINIGAME) {
    if (typeof g.window === 'undefined') g.window = g;
    if (IS_WX && !g.wx) g.wx = wx;
    if (IS_TT && !g.tt) g.tt = tt;
    if (typeof g.document === 'undefined') {
      g.document = {
        createElement(tag: string) {
          if (tag === 'canvas') return createCanvas();
          return { style: {}, addEventListener() {}, removeEventListener() {} };
        },
        getElementById() {
          return null;
        },
        addEventListener() {},
        removeEventListener() {},
        body: { style: {}, appendChild() {} },
        head: { appendChild() {} },
        hidden: false,
        visibilityState: 'visible',
      };
    }
    if (!g.Image) g.Image = (src?: string) => createImage(src);
    if (!g.localStorage) {
      g.localStorage = {
        getItem: (k: string) => storageGet(k),
        setItem: (k: string, v: string) => storageSet(k, String(v)),
        removeItem: (k: string) => {
          try {
            miniHost.removeStorageSync?.(k);
          } catch {
            // 忽略
          }
        },
      };
    }
    try {
      Object.defineProperty(g, 'AudioContext', { value: WxAudioContextShim, configurable: true, writable: true });
    } catch {
      g.AudioContext = WxAudioContextShim;
    }
    if (!g.performance) g.performance = { now: () => Date.now() };
    if (typeof g.requestAnimationFrame !== 'function') {
      g.requestAnimationFrame = (cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 16);
    }
  }
  initFonts();
  if (IS_MINIGAME) {
    screenCanvas = IS_TT ? tt.createCanvas() : wx.createCanvas();
  } else {
    screenCanvas = document.getElementById('wx-preview-canvas') || createCanvas();
    attachBrowserCanvas(screenCanvas);
  }
  const ctx = screenCanvas.getContext('2d');
  return { canvas: screenCanvas, ctx };
}

export const VIEW_W = 750;

export function logicalHeight(): number {
  const m = getMetrics();
  return Math.max(900, Math.round((VIEW_W * m.windowHeight) / Math.max(1, m.windowWidth)));
}

/** 触屏 / 指针事件统一绑定 */
export interface TouchPoint {
  id: number;
  x: number;
  y: number;
}

export function bindTouch(handlers: {
  start: (pts: TouchPoint[], all: TouchPoint[]) => void;
  move: (pts: TouchPoint[], all: TouchPoint[]) => void;
  cancel: () => void;
  end: (pts: TouchPoint[], all: TouchPoint[]) => void;
}) {
  const k = () => VIEW_W / Math.max(1, getMetrics().windowWidth);
  const conv = (arr: any[]): TouchPoint[] => {
    const out: TouchPoint[] = [];
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      const cx = t.clientX !== undefined ? t.clientX : t.x !== undefined ? t.x : t.pageX;
      const cy = t.clientY !== undefined ? t.clientY : t.y !== undefined ? t.y : t.pageY;
      out.push({ id: t.identifier !== undefined ? t.identifier : i, x: Number(cx) * k(), y: Number(cy) * k() });
    }
    return out;
  };
  if (IS_MINIGAME) {
    const onStart = (e: any) => {
      handlers.start(conv(e.changedTouches || []), conv(e.touches || []));
    };
    if (IS_TT) tt.onTouchStart(onStart);
    else wx.onTouchStart(onStart);
    miniHost.onTouchMove((e: any) => {
      handlers.move(conv(e.changedTouches || []), conv(e.touches || []));
    });
    miniHost.onTouchEnd((e: any) => {
      handlers.end(conv(e.changedTouches || []), conv(e.touches || []));
    });
    miniHost.onTouchCancel(handlers.cancel);
    return;
  }
  const map = (e: PointerEvent): TouchPoint => ({ id: e.pointerId, x: (e.clientX - screenCanvas.getBoundingClientRect().left) * k(), y: e.clientY * k() });
  const active = new Map<number, TouchPoint>();
  screenCanvas.style.touchAction = 'none';
  screenCanvas.addEventListener('pointerdown', (e: PointerEvent) => {
    const pt = map(e);
    try {
      screenCanvas.setPointerCapture(e.pointerId);
    } catch {
      // 忽略
    }
    active.set(pt.id, pt);
    handlers.start([pt], [...active.values()]);
  });
  screenCanvas.addEventListener('pointermove', (e: PointerEvent) => {
    const pt = map(e);
    active.set(pt.id, pt);
    handlers.move([pt], [...active.values()]);
  });
  const up = (e: PointerEvent) => {
    const pt = map(e);
    active.delete(pt.id);
    handlers.end([pt], [...active.values()]);
  };
  screenCanvas.addEventListener('pointerup', up);
  screenCanvas.addEventListener('pointercancel', () => { active.clear(); handlers.cancel(); });
}

/** 切后台 / 失焦监听 */
export function bindVisibility(onHide: () => void, onShow: () => void, onBlur: () => void, onPressure: () => void) {
  if (IS_MINIGAME) {
    miniHost.onHide?.(typeof miniHost.onShow === 'function' ? onHide : onBlur);
    miniHost.onShow?.(onShow);
    miniHost.onMemoryWarning?.(onPressure);
    return;
  }
  document.addEventListener('visibilitychange', () => document.hidden ? onHide() : onShow());
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  window.addEventListener('blur', onBlur);
  if (document.hidden) onHide();
}

/** 触感反馈（微信 / 抖音真机） */
export function hapticLight() {
  if (!IS_MINIGAME) return;
  try {
    if (typeof miniHost.vibrateShort === 'function') miniHost.vibrateShort({ type: 'light' });
  } catch {
    // 忽略
  }
}
