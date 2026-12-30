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

export function shadeMap(image: HTMLImageElement, create: Surface) {
  const w = image.naturalWidth || image.width,
    h = image.naturalHeight || image.height;
  if (!w || !h) return null;
  const surface = create(w, h);
  const g = surface.getContext('2d');
  if (!g) return null;
  g.drawImage(image, 0, 0, w, h);
  g.fillStyle = 'rgba(14, 10, 22, 0.24)';
  g.fillRect(0, 0, w, h);
  return surface;
}

// 保留绘制次序，把交替出现的同尺寸图片放在同一张图集。未加载或尺寸不同仍画原图。
type Tile = { sheet: HTMLCanvasElement; x: number; y: number; size: number };
const tiles = new WeakMap<CanvasImageSource, Tile>();
export function drawTile(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  size: number,
) {
  const t = tiles.get(image);
  if (t) ctx.drawImage(t.sheet, t.x, t.y, t.size, t.size, x, y, size, size);
  else ctx.drawImage(image, x, y, size, size);
}

export function makeSheet(create: Surface, size: number, rows: number) {
  const sheet = create(5 * size, rows * size);
  const ctx = sheet.getContext('2d');
  return (image: HTMLImageElement | HTMLCanvasElement, index: number) => {
    if (!ctx || image.width !== size || image.height !== size || index >= 5 * rows) return;
    const x = (index % 5) * size,
      y = Math.floor(index / 5) * size;
    ctx.drawImage(image, x, y);
    tiles.set(image, { sheet, x, y, size });
  };
}

function bakeVariants(pack: SpritePack, modes: TintMode[], create: Surface) {
  const img = pack.base;
  const w = img.naturalWidth || img.width,
    h = img.naturalHeight || img.height;
  if (!w || !h) return;
  const canvas = create(w, h);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.drawImage(img, 0, 0, w, h);
  // 同一张原图只读回一次。保留原始颜色，每种效果共用一个输出缓冲。
  const data = g.getImageData(0, 0, w, h);
  const px = data.data;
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

function spriteLoader(
  create: Surface,
  load: (src: string, ready: (img: HTMLImageElement) => void) => HTMLImageElement,
) {
  const tasks: (() => void)[] = [];
  const addGuest = makeSheet(create, 144, 2);
  let scheduled = false;
  function next() {
    const task = tasks.shift();
    try {
      task?.();
    } catch {
      /* 平台禁止读回时继续用原图 */
    }
    scheduled = tasks.length > 0;
    if (scheduled) requestAnimationFrame(next);
  }
  return (src: string, modes: TintMode[], guest = -1): SpritePack => {
    const pack = {} as SpritePack;
    let queued = false;
    pack.base = load(src, (image) => {
      if (queued) return;
      queued = true;
      if (guest >= 0) addGuest(image, guest);
      tasks.push(() => bakeVariants(pack, modes, create));
      if (!scheduled) {
        scheduled = true;
        afterPaint(next);
      }
    });
    return pack;
  };
}

// 各入口共用食客编号。只优先读取默认摊车和存档里选中的摊车。
export function loadCast(
  create: Surface,
  load: Parameters<typeof spriteLoader>[1],
  carts: string[],
  selected: number,
) {
  const loadSpritePack = spriteLoader(create, load);
  const cartPacks: SpritePack[] = [];
  cartPacks[0] = loadSpritePack(carts[0], ['flash']);
  if (selected && carts[selected]) cartPacks[selected] = loadSpritePack(carts[selected], ['flash']);
  afterPaint(() => {
    carts.forEach((src, i) => {
      cartPacks[i] ??= loadSpritePack(src, ['flash']);
    });
  });
  const guests = [
    'guest_worker',
    'guest_student',
    'guest_selfie',
    'guest_mild',
    'guest_rider',
    'guest_elite',
    'guest_cat',
    'guest_boss',
    'prop_barrel',
    'guest_vip',
  ];
  const guestPacks = guests.map((name, i) =>
    loadSpritePack('./sprites/' + name + '.png', i === 8 ? ['flash'] : ['flash', 'fire', 'slow', 'fed'], i),
  );
  const guestSprites = guestPacks.map((pack) => pack.base);
  return { cartPacks, guestPacks, guestSprites, catSprite: guestSprites[6] };
}

// 常驻暗角按实际画布尺寸只缩放一次，过大的桌面画布继续用小纹理。
export function makeVignette(create: Surface) {
  let surface: HTMLCanvasElement | undefined;
  return (ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, height: number) => {
    const w = ctx.canvas?.width,
      h = ctx.canvas?.height;
    if (!w || !h || w * h > 1200000) {
      ctx.drawImage(source, 0, 0, 750, height);
      return;
    }
    if (!surface || surface.width !== w || surface.height !== h) {
      if (!surface) surface = create(w, h);
      else {
        surface.width = w;
        surface.height = h;
      }
      const brush = surface.getContext('2d');
      if (!brush) {
        surface = undefined;
        ctx.drawImage(source, 0, 0, 750, height);
        return;
      }
      brush.drawImage(source, 0, 0, w, h);
    }
    ctx.drawImage(surface, 0, 0, 750, height);
  };
}
