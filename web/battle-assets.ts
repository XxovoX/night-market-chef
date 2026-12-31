import type { CityId, Game, Thing } from '../assets/scripts/game';
import { guestPose, walkStep, worldTransform } from './battle-draw';
import { makeCombatFx } from './combat-fx';
import { makeBattleLight } from './renderer';

// 保留调用方已经持有的图片引用。每次失败只安排一次重试，成功后移除回调。
export function requestImage(img: HTMLImageElement, src: string, ready?: (img: HTMLImageElement) => void, onError?: () => void) {
  let attempts = 0;
  function request() {
    attempts++;
    const failed = () => {
      img.onload = img.onerror = null;
      if (attempts < 3) setTimeout(request, attempts * 160);
      else onError?.();
    };
    img.onerror = failed;
    img.onload = () => {
      img.onload = img.onerror = null;
      ready?.(img);
    };
    try {
      img.src = src;
    } catch {
      failed();
    }
  }
  request();
  return img;
}

type Surface = (w: number, h: number) => HTMLCanvasElement;
type TintMode = 'flash' | 'fire' | 'slow' | 'fed';
export type SpritePack = { base: HTMLImageElement } & Partial<Record<TintMode, HTMLCanvasElement>>;

export function webSurface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// 首次绘制后再做非首屏工作。早开局可同步调用同一个幂等初始化函数。
export function afterPaint(fn: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(() => fn()));
}

// 镜头每移动一格，只补画新露出的条带。缓存的行列首尾相接，最多四次原尺寸贴回。
const shade = 'rgba(14, 10, 22, 0.24)';
function makeMapCache(image: HTMLImageElement, create: Surface) {
  if (!(image.naturalWidth || image.width) || !(image.naturalHeight || image.height)) return null;
  const surface = create(1, 1);
  const brush = surface.getContext('2d');
  if (!brush) return null;
  let scale = 0;
  const cells: number[] = [];
  return (ctx: CanvasRenderingContext2D, halfW: number, halfH: number) => {
    const m = worldTransform(ctx);
    if (!m || m.a !== m.d || m.a <= 0 || !ctx.canvas || !brush.clip) return false;
    const { width, height } = ctx.canvas;
    const w = Math.round(halfW * 2 * m.a), h = Math.round(halfH * 2 * m.a);
    const x = Math.round(m.e - halfW * m.a), y = Math.round(m.f - halfH * m.a);
    const left = Math.max(0, -x), top = Math.max(0, -y);
    const right = Math.min(w, width - x), bottom = Math.min(h, height - y);
    const unit = 48;
    const cw = Math.min(w, (Math.ceil(width / unit) + 1) * unit);
    const ch = Math.min(h, (Math.ceil(height / unit) + 1) * unit);
    if (cw * ch > 940000 || left >= right || top >= bottom) return false;
    if (scale !== m.a || surface.width !== cw || surface.height !== ch) {
      surface.width = cw;
      surface.height = ch;
      scale = m.a;
      cells.length = 0;
      brush.fillStyle = shade;
    }
    // 以整张原图作采样边界，相邻条带的插值保持连续。
    const dx = cw === w ? w : unit, dy = ch === h ? h : unit;
    const x0 = Math.floor(left / dx) * dx, y0 = Math.floor(top / dy) * dy;
    for (let i = x0; i < right; i += dx) {
      const u = i % cw;
      for (let j = y0; j < bottom; j += dy) {
        const v = j % ch;
        const slot = (v / dy) * (cw / dx) + u / dx;
        const key = j * w + i;
        if (cells[slot] === key) continue;
        brush.save();
        brush.beginPath();
        brush.rect(u, v, dx, dy);
        brush.clip();
        brush.drawImage(image, u - i, v - j, w, h);
        brush.fillRect(u, v, dx, dy);
        brush.restore();
        cells[slot] = key;
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = left; i < right;) {
      const u = i % cw, sw = Math.min(right - i, cw - u);
      for (let j = top; j < bottom;) {
        const v = j % ch, sh = Math.min(bottom - j, ch - v);
        ctx.drawImage(surface, u, v, sw, sh, x + i, y + j, sw, sh);
        j += sh;
      }
      i += sw;
    }
    ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
    return true;
  };
}

export function drawPlaza(
  ctx: CanvasRenderingContext2D, cache: ReturnType<typeof makeMapCache>, image: HTMLImageElement,
  halfW: number, halfH: number, left: number, top: number, right: number, bottom: number,
) {
  if (cache?.(ctx, halfW, halfH)) return;
  const x = Math.max(-halfW, left - 80), y = Math.max(-halfH, top - 80);
  const w = Math.min(halfW, right + 80) - x, h = Math.min(halfH, bottom + 80) - y;
  const sx = (image.naturalWidth || image.width) / (2 * halfW);
  const sy = (image.naturalHeight || image.height) / (2 * halfH);
  ctx.drawImage(image, (x + halfW) * sx, (y + halfH) * sy, w * sx, h * sy, x, y, w, h);
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);
}

// 保留绘制次序，把交替出现的同尺寸图片放在同一张图集。未加载或尺寸不同仍画原图。
type Tile = {
  sheet: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
};
const tiles = new WeakMap<CanvasImageSource, Tile>();
export function drawTile(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  size: number,
) {
  const t = tiles.get(image);
  if (t)
    ctx.drawImage(t.sheet, t.x, t.y, t.w, t.h, x + size * t.dx, y + size * t.dy, size * t.dw, size * t.dh);
  else ctx.drawImage(image, x, y, size, size);
}

export function makeSheet(create: Surface, size: number, rows: number, sourceSize = size) {
  const sheet = create(5 * size, rows * size);
  const ctx = sheet.getContext('2d');
  return (image: HTMLImageElement | HTMLCanvasElement, index: number) => {
    if (!ctx || image.width !== sourceSize || image.height !== sourceSize || index >= 5 * rows) return;
    const x = (index % 5) * size,
      y = Math.floor(index / 5) * size;
    ctx.drawImage(image, x, y, size, size);
    tiles.set(image, { sheet, x, y, w: size, h: size, dx: 0, dy: 0, dw: 1, dh: 1 });
  };
}

// 利用变色时已经读取的 alpha 通道。半透明轮廓也计入，保留两像素采样边。
function trimGuest(image: HTMLImageElement, px: Uint8ClampedArray, w: number, h: number) {
  const tile = tiles.get(image);
  if (!tile || tile.w !== w || tile.h !== h) return;
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!px[(y * w + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = y + 1;
    }
  }
  if (!bottom) return;
  left = Math.max(0, left - 2);
  top = Math.max(0, top - 2);
  tile.x += left;
  tile.y += top;
  tile.w = Math.min(w, right + 2) - left;
  tile.h = Math.min(h, bottom + 2) - top;
  tile.dx = left / w;
  tile.dy = top / h;
  tile.dw = tile.w / w;
  tile.dh = tile.h / h;
}

function bakeVariants(pack: SpritePack, modes: TintMode[], create: Surface, compact: boolean) {
  const img = pack.base;
  const scale = compact ? 0.5 : 1;
  const w = Math.round((img.naturalWidth || img.width) * scale),
    h = Math.round((img.naturalHeight || img.height) * scale);
  if (!w || !h) return;
  const canvas = create(w, h);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.drawImage(img, 0, 0, w, h);
  // 同一张原图只读回一次。保留原始颜色，每种效果共用一个输出缓冲。
  const data = g.getImageData(0, 0, w, h);
  const px = data.data;
  trimGuest(img, px, w, h);
  const source = modes.length === 1 ? px : new Uint8ClampedArray(px);
  for (const mode of modes) {
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 8) continue;
      const r = source[i],
        gr = source[i + 1],
        b = source[i + 2];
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
    const out = mode === modes[0] ? canvas : create(w, h);
    const target = out.getContext('2d');
    if (!target) continue;
    target.putImageData(data, 0, 0);
    pack[mode] = out;
  }
}

type Load = (src: string, ready: (img: HTMLImageElement) => void) => HTMLImageElement;

// 按战斗生命周期管理大贴图。原图和首页共用的小纹理常驻，画质切换先释放再重建。
export function makeBattleAssets(
  create: Surface,
  load: Load,
  carts: string[],
  selected: number,
  initialCompact: boolean,
) {
  const entries: { pack: SpritePack; modes: TintMode[]; guest: number; loaded: boolean }[] = [];
  const surfaces: HTMLCanvasElement[] = [];
  const allocate: Surface = (w, h) => {
    const canvas = create(w, h);
    surfaces.push(canvas);
    return canvas;
  };
  let compact = initialCompact;
  let active = true;
  let combat: ReturnType<typeof makeCombatFx> | undefined;
  let light: ReturnType<typeof makeBattleLight> | undefined;
  let plazaBaked: ReturnType<typeof makeMapCache> = null;
  let addGuest: ReturnType<typeof makeSheet> | undefined;
  const tasks: typeof entries = [];
  let scheduled = false;
  let generation = 0;
  function next(token: number) {
    if (token !== generation) return;
    const entry = tasks.shift();
    if (entry && active) {
      try {
        bakeVariants(entry.pack, entry.modes, allocate, compact);
      } catch {
        // 平台禁止读回时继续使用原图。
      }
    }
    scheduled = tasks.length > 0;
    if (scheduled) requestAnimationFrame(() => next(token));
  }

  function queue(entry: (typeof entries)[number]) {
    if (!active || !entry.loaded || (entry.guest >= 0 && guestPacks[entry.guest] !== entry.pack)) return;
    if (entry.guest >= 0) {
      addGuest ??= makeSheet(allocate, compact ? 72 : 144, 2, 144);
      addGuest(entry.pack.base, entry.guest);
    }
    tasks.push(entry);
    if (!scheduled) {
      scheduled = true;
      const token = generation;
      afterPaint(() => next(token));
    }
  }

  function loadSpritePack(src: string, modes: TintMode[], guest = -1): SpritePack {
    const pack = {} as SpritePack;
    const entry = { pack, modes, guest, loaded: false };
    entries.push(entry);
    pack.base = load(src, (image) => {
      pack.base = image;
      entry.loaded = true;
      queue(entry);
    });
    return pack;
  }

  let mapSurface: HTMLCanvasElement | undefined;
  function bakeMap(img: HTMLImageElement) {
    if (active && !compact && !plazaBaked) plazaBaked = makeMapCache(img, () => mapSurface ??= create(1, 1));
  }
  let impacts: HTMLImageElement | undefined;
  afterPaint(() => load('./sprites/impact.png', image => {
    impacts = image;
    combat?.loadImpacts(image);
  }));
  let art: HTMLImageElement | undefined;
  afterPaint(() => load('./sprites/combat.png', image => {
    art = image;
    combat?.loadArt(image);
  }));
  let useCityMap = false;
  const lake = load('./sprites/plaza_map.jpg', img => { if (!useCityMap) bakeMap(img); });
  let plazaMap = lake;
  function setPlaza(localMap?: HTMLImageElement) {
    const image = localMap ?? lake;
    if (image === plazaMap) return;
    useCityMap = !!localMap;
    plazaMap = image;
    plazaBaked = null;
    bakeMap(image);
  }
  const cartPacks: SpritePack[] = [];
  cartPacks[0] = loadSpritePack(carts[0], ['flash']);
  if (selected && carts[selected]) cartPacks[selected] = loadSpritePack(carts[selected], ['flash']);
  afterPaint(() => {
    carts.forEach((src, i) => {
      cartPacks[i] ??= loadSpritePack(src, ['flash']);
    });
  });
  const guests = [
    './sprites/guest_worker.png',
    './sprites/guest_student.png',
    './sprites/guest_selfie.png',
    './sprites/guest_mild.png',
    './sprites/guest_rider.png',
    './sprites/guest_elite.png',
    './sprites/guest_cat.png',
    './sprites/guest_boss.png',
    './sprites/prop_barrel.png',
    './sprites/guest_vip.png',
  ];
  const guestPacks: SpritePack[] = [];
  for (const [i, name] of guests.entries()) {
    guestPacks.push(loadSpritePack(name, i === 8 ? ['flash'] : ['flash', 'fire', 'slow', 'fed'], i));
  }
  const guestSprites = guestPacks.map((pack) => pack.base);
  const original = guestPacks.slice();
  let local: SpritePack[] | undefined;
  let actor: SpritePack | undefined;
  let jade: HTMLImageElement | undefined;
  let selectedCity: CityId = 'hangzhou';
  function selectGuests(cityId: CityId) {
    if (cityId === selectedCity) return;
    selectedCity = cityId;
    const wuhan = cityId === 'wuhan';
    if (cityId === 'chengdu') jade ??= load('./sprites/cd_jade.png', image => { jade = image; });
    if (cityId === 'chengdu') actor ??= loadSpritePack('./sprites/cd_master.png', ['flash','fire','slow','fed'], 7);
    // 旧画面可能仍在烘焙。先撤销离屏任务，再给当前城市的食客分配同一组图集槽位。
    const resume = active;
    if (resume) release();
    if (wuhan && !local) {
      local = original.slice();
      local[0] = loadSpritePack('./sprites/wh_runner.png', ['flash','fire','slow','fed'], 0);
      local[1] = loadSpritePack('./sprites/wh_dancer.png', ['flash','fire','slow','fed'], 1);
      local[7] = loadSpritePack('./sprites/wh_master.png', ['flash','fire','slow','fed'], 7);
    }
    for (const i of [0,1,7]) {
      guestPacks[i] = cityId === 'chengdu' && i === 7 ? actor! : wuhan ? local![i] : original[i];
      guestSprites[i] = guestPacks[i].base;
    }
    if (resume) prepare(compact);
  }
  // 普通步态只有两帧、两种朝向。直接从原图按当前屏幕像素绘制，受击和变色仍逐帧处理。
  let steps: HTMLCanvasElement | undefined;
  const sizes: number[] = [];
  function drawWalker(ctx: CanvasRenderingContext2D, e: Thing, game: Game, flip: number, base: DOMMatrix) {
    if (compact || e.kind >= 5 || e.flash > 0 || e.slow > 0 || e.impact > 0 || e.squish > 0 ||
        Math.abs(e.kbx) + Math.abs(e.kby) > 70 || base.a !== base.d) return false;
    const size = e.r * 2.55, pixels = base.a * size;
    const side = 72;
    if (pixels <= 0 || pixels * 1.13 + 5 * base.a + 2 > side) return false;
    const row = walkStep(e, e.age) + (flip < 0 ? 2 : 0);
    const index = e.kind + row * 5, x = e.kind * side, y = row * side;
    steps ??= allocate(5 * side, 4 * side);
    if (sizes[index] !== pixels) {
      const brush = steps.getContext('2d');
      if (!brush) return false;
      brush.clearRect(x, y, side, side);
      brush.save();
      brush.translate(x + side / 2, y + side / 2);
      brush.scale(base.a, base.a);
      brush.translate(-e.x, -e.y);
      guestPose(brush, e, game, flip);
      drawTile(brush, guestSprites[e.kind], -size / 2, -size / 2, size);
      brush.restore();
      sizes[index] = pixels;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(steps, x, y, side, side, Math.round(base.e + base.a * e.x) - side / 2,
      Math.round(base.f + base.d * e.y) - side / 2, side, side);
    return true;
  }
  function release() {
    steps = undefined;
    sizes.length = 0;
    active = scheduled = false;
    generation++;
    tasks.length = 0;
    for (const { pack, modes } of entries) {
      tiles.delete(pack.base);
      for (const mode of modes) delete pack[mode];
    }
    addGuest = undefined;
    combat = undefined;
    light = undefined;
    plazaBaked = null;
    if (mapSurface) mapSurface.width = mapSurface.height = 1;
    for (const canvas of surfaces) canvas.width = canvas.height = 1;
    surfaces.length = 0;
  }

  function prepare(low: boolean) {
    if (active && compact !== low) release();
    if (!active) {
      compact = low;
      active = true;
      bakeMap(plazaMap);
      for (const entry of entries) queue(entry);
    }
    if (!combat) {
      combat = makeCombatFx(allocate, compact);
      if (art) combat.loadArt(art);
      if (impacts) combat.loadImpacts(impacts);
    }
    light ??= makeBattleLight(allocate);
  }
  afterPaint(() => {
    if (active) prepare(compact);
  });
  return {
    cartPacks,
    guestPacks,
    selectGuests,
    guestSprites,
    get jade() { return jade && (jade.naturalWidth || jade.width) ? jade : undefined; },
    drawWalker,
    catSprite: guestSprites[6],
    setPlaza,
    get plazaMap() { return plazaMap; },
    get plazaBaked() {
      return plazaBaked;
    },
    get combat() {
      return combat!;
    },
    get light() {
      return light!;
    },
    prepare,
    release,
  };
}

// 常驻暗角按实际画布尺寸只缩放一次，过大的桌面画布继续用小纹理。
export function makeVignette(create: Surface) {
  let surface: HTMLCanvasElement | undefined;
  let fullHeight = 0;
  function clear() {
    if (surface) surface.width = surface.height = 1;
    surface = undefined;
  }
  const draw = (
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    height: number,
    compact = false,
  ) => {
    const w = ctx.canvas?.width,
      h = ctx.canvas?.height;
    const m = compact ? undefined : worldTransform(ctx);
    if (!m || !w || !h || w * h > 1200000 || m.e || m.f ||
        Math.round(m.a * 750) !== w || Math.round(m.d * height) !== h) {
      clear();
      ctx.drawImage(source, 0, 0, 750, height);
      return;
    }
    // 暗角上下对称。奇数高度的中心行只贴一次。
    const half = Math.ceil(h / 2);
    if (!surface || surface.width !== w || fullHeight !== h) {
      fullHeight = h;
      if (!surface) surface = create(w, half);
      else {
        surface.width = w;
        surface.height = half;
      }
      const brush = surface.getContext('2d');
      if (!brush) {
        surface = undefined;
        ctx.drawImage(source, 0, 0, 750, height);
        return;
      }
      brush.drawImage(source, 0, 0, w, h);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(surface, 0, 0);
    ctx.setTransform(1, 0, 0, -1, 0, h);
    ctx.drawImage(surface, 0, 0, w, h - half, 0, 0, w, h - half);
    ctx.restore();
  };
  return Object.assign(draw, { clear });
}
